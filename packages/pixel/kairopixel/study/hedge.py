"""
One-to-one check of plants.Hedge against Pocket Academy 3's hedges.

The game draws its hedge four times; three stand whole: two in the fence's image and one, taller,
by the gate. For each, the layout is painted with the colour the game uses most under each role
there, and compared pixel by pixel:

  shape   pixels one has and the other has not
  colour  pixels both have, of a different colour
  off     those that differ by more than furniture.FAR in some channel
  level   pixels whose brightness is within a tenth of the brightness the role has at the fence's
          right hedge. The rules were written against that one, so the other two test them.

The game's own copies set the measure: the first lines print how far they are from each other.

Usage:
    python3 -m kairopixel.study.hedge
"""

from __future__ import annotations
import colorsys
from collections import defaultdict
from statistics import median

from .. import reference
from ..plants import Hedge
from . import kairo_assets as ka
from .furniture import FAR, fit_colours, sheet
from .native_grid import CACHE

# Where each hedge stands in its image: the clip, the piece, the corner of the hedge, its layout.
HEDGES = {
    'fence, right': ('fence', 0, (32, 21), Hedge()),
    'fence, left': ('fence', 0, (14, 12), Hedge()),
    'gate': ('gate1', 1, (0, 21), Hedge(tall=True)),
}


def brightness(colour) -> float:
    return colorsys.rgb_to_hsv(colour[0] / 255, colour[1] / 255, colour[2] / 255)[2]


def leaf(colour) -> bool:
    h, s, _ = colorsys.rgb_to_hsv(colour[0] / 255, colour[1] / 255, colour[2] / 255)
    return colour[3] > 0 and 55 <= h * 360 <= 150 and s > 0.35


def original(name: str) -> dict[tuple[int, int], tuple[int, int, int, int]]:
    """The hedge's own pixels, the green ones, from its corner."""
    room, n, (x0, y0), hedge = HEDGES[name]
    names = ka.read_list('chip', 'img.inf')
    key = [k for k in ka.read_clip('chip', room).frame(0) if k.image >= 0][n]
    x, y, w, h = key.source
    im = ka.read_sheet('chip', names[key.image][0]).crop((x, y, x + w, y + h))
    im = im.crop(im.getbbox())
    out = {}
    for (px, py) in ((px, py) for px in range(19 if hedge.tall else 18) for py in range(14 if hedge.tall else 12)):
        if x0 + px < im.width and y0 + py < im.height and leaf(im.getpixel((x0 + px, y0 + py))):
            out[px, py] = im.getpixel((x0 + px, y0 + py))
    return out


def main() -> None:
    if not reference.HEDGE_FENCE:
        raise SystemExit(reference.MISSING)
    if not ka.ASSETS.exists():
        raise SystemExit(f'no sprite files at {ka.ASSETS}; see kairo_assets.py')
    found = {name: original(name) for name in HEDGES}
    a, b = found['fence, right'], found['fence, left']
    both = set(a) & set(b)
    print(f'the game\'s two hedges at the fence, against each other: {len(a)} pixels, shape {len(set(a) ^ set(b))}, '
          f'colour {sum(a[p] != b[p] for p in both)}, off {sum(max(abs(s - t) for s, t in zip(a[p], b[p])) > FAR for p in both)}, '
          f'level {sum(abs(brightness(a[p]) - brightness(b[p])) <= 0.1 for p in both)} of {len(both)}')
    by_role = defaultdict(list)
    for p, role in Hedge().layout().items():
        if p in a:
            by_role[role].append(brightness(a[p]))
    levels = {role: median(values) for role, values in by_role.items()}
    print('brightness by role, at the fence\'s right hedge: ' + ', '.join(f'{r[6:]} {v:.2f}' for r, v in sorted(levels.items(), key=lambda rv: -rv[1])))
    print(f'{"hedge":14s}{"pixels":>7s}{"shape":>7s}{"colour":>7s}{"off":>7s}{"level":>10s}')
    for name, (_, _, _, hedge) in HEDGES.items():
        o = found[name]
        layout = hedge.layout()
        col = fit_colours(layout, o, set())
        ours = {p: col[r] for p, r in layout.items() if r in col}
        shared = set(ours) & set(o)
        level = sum(abs(levels.get(layout[p], 0.6) - brightness(o[p])) <= 0.1 for p in shared)
        print(f'{name:14s}{len(o):7d}{len(set(ours) ^ set(o)):7d}{sum(ours[p] != o[p] for p in shared):7d}'
              f'{sum(max(abs(s - t) for s, t in zip(ours[p], o[p])) > FAR for p in shared):7d}{level:6d} of {len(shared)}')
        sheet(o, ours, set(), CACHE / '_assets' / f'hedge-{name.replace(", ", "-")}.png')
    print(f'sheets: {CACHE / "_assets"}/hedge-*.png')


if __name__ == '__main__':
    main()
