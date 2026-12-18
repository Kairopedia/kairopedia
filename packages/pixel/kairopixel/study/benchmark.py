"""
1:1 replica benchmark: scores engine sprites against the Kairosoft sprites they replicate.

Each case cuts one sprite out of a cached 1x native grid (see native_grid.py), builds the
engine's replica with the reference palette, aligns the two, and reports:
  - size:   bounding box of the reference and of the replica (must be equal for a 1:1 replica)
  - shape:  silhouette overlap, intersection over union
  - pixels: share of the union where both have a pixel and the colours agree

Store JPEGs add noise to every reference pixel, so colours agree when they are within
COLOR_TOLERANCE; a faithful replica of a shaded sprite stays a little under 100%.

The three figures and the chair are built from the transcribed pieces of reference.py, which
are kept with the game art; without it they are skipped and the table is scored alone.

Usage:
    python3 -m kairopixel.study.native_grid fetch burger-bistro-story forest-camp-story cafe-master-story game-dev-story
    python3 -m kairopixel.study.benchmark            # prints scores, writes comparison sheets
"""

from __future__ import annotations
import sys
from collections.abc import Callable
from dataclasses import dataclass
from PIL import Image

from .. import reference as reference_parts
from ..character import REFERENCE_CHARACTERS, build_character
from ..engine import PixelCanvas
from .native_grid import CACHE, isolate_sprite, load_native
from ..props import office_chair, work_table

COLOR_TOLERANCE = 72  # summed RGB distance

Pixels = dict[tuple[int, int], tuple[int, int, int]]


@dataclass(frozen=True)
class Case:
    name: str
    game: str
    shot: int
    box: tuple[int, int, int, int]                     # sprite bounding box in the native grid
    floor_boxes: tuple[tuple[int, int, int, int], ...]  # bare background next to the sprite
    build: Callable[[], PixelCanvas]
    # Pixels of the box, by their position in it, that belong to something else (furniture
    # that overlaps the box); they are left out of the reference.
    ignore: Callable[[int, int], bool] | None = None


def _reference_character(name: str) -> Callable[[], PixelCanvas]:
    return lambda: build_character(**REFERENCE_CHARACTERS[name], floor_shadow=False)


# The cases that are built from the reference pieces.
COPIES = ('burger-man', 'camp-boy', 'cafe-waitress', 'office-chair')

CASES = [
    Case('burger-man', 'burger-bistro-story', 0, (148, 163, 13, 23), ((128, 150, 10, 10),), _reference_character('burger-man')),
    Case('camp-boy', 'forest-camp-story', 0, (126, 165, 16, 27), ((100, 176, 12, 10),), _reference_character('camp-boy')),
    # A lamp glows behind her right arm, so the background needs a second sample there.
    Case('cafe-waitress', 'cafe-master-story', 0, (56, 80, 15, 26), ((30, 92, 14, 10), (70, 94, 2, 10)), _reference_character('cafe-waitress')),
    # The table stands on a rug; its shadow counts as floor. A chair stands behind its left
    # edge, another desk behind its right edge and beside its right leg, a chair at the
    # lower right of the box.
    Case('work-table', 'game-dev-story', 4, (139, 90, 50, 39), ((140, 125, 10, 4), (160, 127, 14, 3), (162, 114, 10, 5)),
         work_table, ignore=lambda x, y: (
             x < 34 - 2 * y or x > 35 + 2 * y                              # above the top's two back edges
             or (42 <= x <= 45 and 14 <= y <= 16) or (x in (44, 45) and y == 13)  # between the slab and the right leg
             or (x > 30 and y > 30)                                         # lower right corner
         )),
    # The chair stands in the shadow of a desk, whose edge runs down past its back rest.
    Case('office-chair', 'game-dev-story', 4, (215, 155, 14, 23), ((232, 166, 10, 10), (209, 163, 6, 6)),
         office_chair, ignore=lambda x, y: x <= 10 - 2 * y),
]


def opaque_pixels(canvas: PixelCanvas) -> Pixels:
    pts = {p: col[:3] for p, col in canvas.grid.items() if col[3] == 255}
    x0, y0 = min(x for x, _ in pts), min(y for _, y in pts)
    return {(x - x0, y - y0): col for (x, y), col in pts.items()}


def bounds(pixels: Pixels) -> tuple[int, int]:
    return max(x for x, _ in pixels) + 1, max(y for _, y in pixels) + 1


def score(reference: Pixels, replica: Pixels) -> dict:
    """Best alignment within +-4 px; see the module docstring for the metrics."""
    best = None
    for dx in range(-4, 5):
        for dy in range(-4, 5):
            shifted = {(x + dx, y + dy): col for (x, y), col in replica.items()}
            both = reference.keys() & shifted.keys()
            union = len(reference.keys() | shifted.keys())
            agree = sum(1 for p in both if sum(abs(a - b) for a, b in zip(reference[p], shifted[p])) <= COLOR_TOLERANCE)
            result = {'shape': len(both) / union, 'pixels': agree / union, 'offset': (dx, dy)}
            if best is None or result['pixels'] > best['pixels']:
                best = result
    return best | {'reference_size': bounds(reference), 'replica_size': bounds(replica)}


def comparison_sheet(reference: Pixels, replica: Pixels, offset: tuple[int, int], scale: int = 12) -> Image.Image:
    """Reference, replica, and a difference map (red: colour differs, magenta: only one side has a pixel)."""
    shifted = {(x + offset[0], y + offset[1]): col for (x, y), col in replica.items()}
    pts = reference.keys() | shifted.keys()
    x0, y0 = min(x for x, _ in pts), min(y for _, y in pts)
    w, h = max(x for x, _ in pts) - x0 + 1, max(y for _, y in pts) - y0 + 1
    panel_w = w + 2
    sheet = Image.new('RGB', (panel_w * 3, h + 2), (255, 255, 255))
    for p in pts:
        x, y = p[0] - x0 + 1, p[1] - y0 + 1
        ref, rep = reference.get(p), shifted.get(p)
        if ref:
            sheet.putpixel((x, y), ref)
        if rep:
            sheet.putpixel((panel_w + x, y), rep)
        if not (ref and rep):
            sheet.putpixel((panel_w * 2 + x, y), (255, 0, 255))
        elif sum(abs(a - b) for a, b in zip(ref, rep)) > COLOR_TOLERANCE:
            sheet.putpixel((panel_w * 2 + x, y), (230, 30, 30))
        else:
            sheet.putpixel((panel_w * 2 + x, y), (225, 225, 225))
    return sheet.resize((sheet.width * scale, sheet.height * scale), Image.NEAREST)


def run(cases: list[Case]) -> int:
    if not reference_parts.AVAILABLE:
        skipped = [c.name for c in cases if c.name in COPIES]
        cases = [c for c in cases if c.name not in COPIES]
        print(f'{reference_parts.MISSING}; skipped: {", ".join(skipped)}')
    missing = sorted({c.game for c in cases if not (CACHE / c.game / f'{c.shot}.native.png').exists()})
    if missing:
        print(f'missing reference grids; run: python3 -m kairopixel.study.native_grid fetch {" ".join(missing)}')
        return 2
    out_dir = CACHE / 'benchmark'
    out_dir.mkdir(exist_ok=True)
    for case in cases:
        reference = isolate_sprite(load_native(case.game, case.shot), case.box, case.floor_boxes)
        if case.ignore:
            reference = {p: col for p, col in reference.items() if not case.ignore(*p)}
        replica = opaque_pixels(case.build())
        result = score(reference, replica)
        comparison_sheet(reference, replica, result['offset']).save(out_dir / f'{case.name}.png')
        ref_w, ref_h = result['reference_size']
        rep_w, rep_h = result['replica_size']
        print(f'{case.name:14s} size {rep_w}x{rep_h} (reference {ref_w}x{ref_h})  '
              f'shape {result["shape"]:.0%}  pixels {result["pixels"]:.0%}')
    print(f'comparison sheets: {out_dir}')
    return 0


if __name__ == '__main__':
    sys.exit(run(CASES))
