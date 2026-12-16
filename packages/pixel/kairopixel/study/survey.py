"""
Character survey: find every front-facing chibi in the cached 1x native grids and measure it.

A Kairosoft character's face has a fixed signature (see character.py): a 2x1 red mouth, a 2x2
highlight directly above it, and two dark pupils one column outside the highlight, three rows
above the mouth. `find_faces` scans a native grid for that signature, `measure` cuts the
figure around each hit and reads its proportions and colours, and `run` writes:

  .ref-cache/survey/characters.json   one record per character
  .ref-cache/survey/measured-*.png    contact sheets of the characters measured
  .ref-cache/survey/unmeasured-*.png  faces found whose head could not be separated from its surroundings
  .ref-cache/survey/head-model.json   per head cell: coverage, skin share, mean hair brightness
  .ref-cache/survey/hairstyle-N.png   the bare heads of each hairstyle cluster (see hair_clusters)
  .ref-cache/survey/hats-0.png        the heads labelled as wearing a hat (see HEADWEAR)
  .ref-cache/survey/legs-0.png        the legs of the standing figures
  stdout                              the distributions the original parts are drawn from, and
                                      where the heads of character.ORIGINAL_CHARACTERS fall
                                      within them

Characters seen from behind, in profile, or wearing glasses have no such face and are not
found. Menu portraits are larger than 1x sprites and are filtered out by size.

Whole figures: a figure counts as whole when its dark outline runs unbroken from the top of
the head to the feet. Many outfits do not draw it that way (red-brown lines close the hands,
cloth-coloured lines edge the torso), so the whole figures are a subset that leans to
dark-edged outfits, and everything measured below the neck (height, body width, torso, arms,
tops, clothes, legs, shoes) describes that subset only. The original cast is drawn the way the
outfits are and cannot be read this way at all: only its heads are checked here. What is
below the neck is checked by study/replica.py, which rebuilds original outfits pixel by pixel.

Arms: each arm of a whole figure is read as down, out, raised or hidden from the skin near
the silhouette's edge (see _arms), and the figure's width is taken on the row where the hands
end.

A figure's height ends at its feet: the dark band under them is measured apart (see _band),
and only figures with such a band count as standing for the leg measures.

Colour measures: the hair area (the hat, on a head with one) is split into three tones by brightness, and
each tone's share, saturation and brightness relative to the lightest tone is recorded; the
clothes get brightness quartiles and a median saturation. The top (rows 3 to 9 below the
mouth) is split into three tones the same way. Pixels that pass the skin or
highlight test are left out of both, so white shirts do not count as clothes and blond
highlights with a blue channel above 80 do not count as hair.

Line art: `hairline dark` is the share of the cells where hair meets the face that are drawn
in the outline colour (see _hairline), and `top line share` the share of outline-coloured
cells inside a top (see top_measures).

Usage:
    python3 -m kairopixel.study.native_grid fetch-all
    python3 -m kairopixel.study.survey
"""

from __future__ import annotations
import colorsys
import json
import random
import statistics
from collections import Counter
from pathlib import Path
from PIL import Image, ImageDraw

from .native_grid import CACHE

RGB = tuple[int, int, int]
CELL_W, CELL_H = 32, 40  # crop around a face; the left mouth pixel sits at (AXIS, MOUTH_Y)
AXIS, MOUTH_Y = 15, 17
OUTLINE_MAX = 160        # summed RGB below this is outline or the darkest hair tone


# Headwear of the surveyed heads, labelled by eye on the contact sheets and keyed by game,
# screenshot and the corner of the head's cell: 'hat' covers the crown (caps, hats, helmets,
# bandanas, toques); 'other' is left out of both the hair and the hat figures (visors and
# headbands with hair above them, a bald head, a mascot head, two unclear ones). Every other
# head is bare hair. Steam can replace a screenshot; run() prints how many labels still match.
HEADWEAR: dict[tuple[str, int, int, int], str] = {
    ('anime-studio-story', 3, 263, 112): 'hat',
    ('biz-builder-delux', 3, 106, 175): 'hat',
    ('biz-builder-delux', 5, 222, 62): 'hat',
    ('cafe-master-story', 0, 46, 73): 'hat',
    ('grand-prix-story', 5, 285, 1): 'hat',
    ('grand-prix-story', 5, 345, 31): 'hat',
    ('heian-city-story', 0, 109, 97): 'hat',
    ('hot-springs-story', 2, 278, 95): 'hat',
    ('mega-mall-story-2', 0, 494, 243): 'hat',
    ('mega-mall-story-2', 4, 128, 181): 'hat',
    ('pocket-stables', 0, 224, 80): 'hat',
    ('pocket-stables', 3, 280, 164): 'hat',
    ('skating-rink-story', 4, 226, 287): 'hat',
    ('station-manager', 0, 209, 50): 'hat',
    ('tennis-club-story', 2, 196, 93): 'hat',
    ('tennis-club-story', 4, 362, 166): 'hat',
    ('the-ramen-sensei', 2, 134, 167): 'hat',
    ('the-ramen-sensei', 3, 50, 107): 'hat',
    ('the-ramen-sensei', 4, 302, 1): 'hat',
    ('the-ramen-sensei', 7, 67, 31): 'hat',
    ('the-ramen-sensei', 8, 13, 122): 'hat',
    ('the-sushi-spinnery', 0, 146, 48): 'hat',
    ('the-sushi-spinnery', 7, 371, 35): 'hat',
    ('tropical-resort-story', 3, 156, 177): 'hat',
    ('tv-studio-story', 4, 235, 71): 'hat',
    ('anime-studio-story', 3, 163, 166): 'other',
    ('biz-builder-delux', 5, 271, 62): 'other',
    ('biz-builder-delux', 5, 124, 102): 'other',
    ('mega-mall-story-2', 4, 402, 236): 'other',
    ('oh-edo-towns', 0, 365, 118): 'other',
    ('pocket-arcade-story', 1, 222, 102): 'other',
    ('pocket-arcade-story', 3, 314, 152): 'other',
    ('the-sushi-spinnery', 2, 208, 93): 'other',
    ('the-sushi-spinnery', 3, 163, 123): 'other',
    ('the-sushi-spinnery', 9, 388, 81): 'other',
    ('tv-studio-story', 0, 359, 76): 'other',
}
LEG_DX = range(-8, 9)     # legs: columns relative to the centre of the feet
LEG_UP = 5                # legs: rows above the feet row


def _dark(c: RGB) -> bool:
    return sum(c) < 200


def _mouth(c: RGB) -> bool:
    return c[0] > 215 and c[1] < 120 and c[2] < 130


def _highlight(c: RGB) -> bool:
    return c[0] > 228 and c[1] > 215 and c[2] > 170


def _skin(c: RGB) -> bool:
    """Lit skin and blush: warm, light, red above green above blue."""
    return c[0] > 205 and 130 < c[1] < 240 and 80 < c[2] < 215 and c[0] - c[2] > 40 and c[0] >= c[1]


def find_faces(native: Image.Image) -> list[tuple[int, int]]:
    """Left mouth pixel (x, y) of every face signature in the grid."""
    px = native.load()
    w, h = native.size
    faces = []
    for y in range(6, h - 4):
        for x in range(3, w - 4):
            if not (_mouth(px[x, y]) and _mouth(px[x + 1, y])):
                continue
            if _mouth(px[x - 1, y]) or _mouth(px[x + 2, y]):
                continue  # wider than a mouth: ribbon, flower, UI
            if not all(_highlight(px[x + dx, y - dy]) for dx in (0, 1) for dy in (1, 2)):
                continue
            if not (_dark(px[x - 1, y - 3]) and _dark(px[x + 2, y - 3])):
                continue
            if not (_skin(px[x, y - 3]) and _skin(px[x + 1, y - 3])):
                continue
            faces.append((x, y))
    return faces


def _outline_component(px, seeds: list[tuple[int, int]], max_y: int = CELL_H - 1) -> set[tuple[int, int]]:
    """Dark pixels 8-connected to `seeds` down to row `max_y`: the outline and whatever dark it touches."""
    seen: set[tuple[int, int]] = set()
    stack = list(seeds)
    while stack:
        x, y = stack.pop()
        if (x, y) in seen or not (0 <= x < CELL_W and 0 <= y <= max_y) or sum(px[x, y]) >= OUTLINE_MAX:
            continue
        seen.add((x, y))
        stack += [(x + dx, y + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if dx or dy]
    return seen


def _extent(component: set[tuple[int, int]]) -> dict[int, tuple[int, int]] | None:
    """Row -> (leftmost, rightmost) outline pixel, or None when the outline leaves the cell or has a gap."""
    rows: dict[int, list[int]] = {}
    for x, y in component:
        rows.setdefault(y, []).append(x)
    extent = {y: (min(xs), max(xs)) for y, xs in rows.items()}
    if min(rows) == 0 or any(lo == 0 or hi == CELL_W - 1 for lo, hi in extent.values()):
        return None
    if len(rows) != max(rows) - min(rows) + 1:
        return None
    return extent


def measure(native: Image.Image, face: tuple[int, int]) -> dict | None:
    """
    Silhouette and hair of the character whose left mouth pixel is at `face`.

    The silhouette is the row-by-row extent of the dark outline connected to the top of the
    head. The head is measured whenever its outline stands clear of other dark objects; the
    record gets `height` and `body_width` only when the whole figure does. Returns None when
    not even the head can be separated (crowds, portraits, faces behind furniture).
    """
    fx, fy = face
    x0, y0 = fx - AXIS, fy - MOUTH_Y
    if x0 < 0 or y0 < 0 or x0 + CELL_W > native.width or y0 + CELL_H > native.height:
        return None
    px = native.crop((x0, y0, x0 + CELL_W, y0 + CELL_H)).load()

    # Seeds: the dark pixels above the eyes on the mouth column. The top one is the outline;
    # the others are dark hair strands, which may or may not touch it.
    seeds = [(AXIS, y) for y in range(MOUTH_Y - 14, MOUTH_Y - 4) if sum(px[AXIS, y]) < OUTLINE_MAX]
    if not seeds:
        return None
    neck_limit = MOUTH_Y + 3
    component = _outline_component(px, seeds, max_y=neck_limit)
    extent = _extent(component)
    if extent is None or max(extent) < neck_limit:
        return None
    top = min(extent)

    def width(y: int) -> int:
        return extent[y][1] - extent[y][0] + 1

    # The neck is the narrowest row just below the mouth; the head ends on the row above it.
    neck = min(range(MOUTH_Y + 1, neck_limit + 1), key=lambda y: (width(y), y))
    head_rows = neck - top
    head_w = max(width(y) for y in range(top, neck))
    eye_row = MOUTH_Y - 3
    if not (10 <= head_rows <= 17 and 10 <= head_w <= 20):
        return None
    left_gap, right_gap = (AXIS - 1) - extent[eye_row][0], extent[eye_row][1] - (AXIS + 2)
    facing = 'right' if right_gap < left_gap else ('left' if left_gap < right_gap else 'front')

    # Hair: inside the head silhouette above the eyes, without skin and without the 1 px rim.
    hair = [
        px[x, y]
        for y in range(top + 1, eye_row - 1) for x in range(extent[y][0] + 1, extent[y][1])
        if not _skin(px[x, y]) and not _highlight(px[x, y])
    ]
    record = {
        'grid': _head_grid(px, extent, top, neck, facing),
        'head_rows': head_rows,
        'head_width': head_w,
        'face_width': extent[eye_row][1] - extent[eye_row][0] + 1,
        'eye_rows': 1 + sum(1 for dy in (-1, 1) if sum(px[AXIS - 1, eye_row + dy]) < 420),
        'facing': facing,
        'hair_tones': _tones(hair),
        'skin': _median_rgb([px[x, y] for y in range(eye_row - 1, MOUTH_Y + 1)
                             for x in range(extent[y][0] + 1, extent[y][1]) if _skin(px[x, y])]),
        'outline': _median_rgb([px[x, y] for y, pair in extent.items() for x in pair]),
        'box': [x0, y0, CELL_W, CELL_H],
    }
    record['face'] = _face_grid(px, extent, facing, record['skin'])
    record['hair_grid'] = _tone_grid(px, extent, facing, record['hair_tones'], GRID_DY, GRID_DX, top, neck)
    record['hairline'] = _hairline(px, extent, top)
    record['crown'] = _crown(component) if facing != 'left' else _crown(component)[::-1]

    full = _extent(_outline_component(px, seeds))
    band: list[list[int]] = []
    band_width = 0
    if full:
        # The dark band under the feet joins the outline; the figure ends at the feet.
        inside, band, band_width = _band(px, full)
        for _ in range(inside):
            del full[max(full)]
    if full and 19 <= max(full) - top + 1 <= 30 and max(full) < CELL_H - 1:
        extent = full
        record['height'] = max(full) - top + 1
        record['body_width'] = max(full[y][1] - full[y][0] + 1 for y in range(neck, min(neck + 7, max(full) + 1)))
        # Clothes: everything below the neck inside the silhouette that is not skin or outline.
        record['clothes'] = _palette([
            px[x, y] for y in range(neck + 1, max(full)) for x in range(full[y][0] + 1, full[y][1])
            if not _skin(px[x, y]) and not _highlight(px[x, y]) and sum(px[x, y]) >= OUTLINE_MAX
        ])
        split = record['clothes']['luma'] if record['clothes'] else 110
        record['top_tones'] = _tones([
            px[x, MOUTH_Y + dy] for dy in TOP_DY if MOUTH_Y + dy in full
            for x in range(full[MOUTH_Y + dy][0] + 1, full[MOUTH_Y + dy][1])
            if not _skin(px[x, MOUTH_Y + dy]) and not _highlight(px[x, MOUTH_Y + dy])
            and sum(px[x, MOUTH_Y + dy]) >= OUTLINE_MAX
        ])
        record['top'] = _tone_grid(px, full, facing, record['top_tones'], TOP_DY, FACE_DX)
        record['torso'] = _figure_grid(px, full, facing, record['skin'], [MOUTH_Y + dy for dy in TORSO_DY], split)
        record['arms'] = _arms(px, full, facing)
        legs = _legs(px, full, facing, band)
        if legs:
            record['legs'], record['legs_info'] = legs
            record['legs_info']['band wider'] = band_width - record['legs_info']['shoe width']
    # Rows relative to the mouth, mirrored so that every figure faces right:
    # (pixels left of the axis, pixels right of the 2 px mouth).
    record['profile'] = {
        y - MOUTH_Y: [AXIS - lo, hi - (AXIS + 1)] if facing != 'left' else [hi - (AXIS + 1), AXIS - lo]
        for y, (lo, hi) in extent.items()
    }
    return record


GRID_DX = range(-10, 9)   # columns relative to the left mouth pixel, facing right
GRID_DY = range(-13, 3)   # rows relative to the mouth


def _head_grid(px, extent: dict[int, tuple[int, int]], top: int, neck: int, facing: str) -> list[str]:
    """
    The head as text, mirrored to face right: '.' outside, 'o' the 1 px rim, 's' skin, and for
    every other pixel (hair, hat) a digit 0-9, its brightness within that head's own range.
    """
    inside = [
        (x, y) for y in range(top + 1, neck) for x in range(extent[y][0] + 1, extent[y][1])
        if not _skin(px[x, y]) and not _highlight(px[x, y]) and y < MOUTH_Y - 1
    ]
    lumas = sorted(_luma(px[p]) for p in inside) or [0.0]
    lo, hi = lumas[len(lumas) // 20], lumas[-1 - len(lumas) // 20]
    rows = []
    for dy in GRID_DY:
        y, row = MOUTH_Y + dy, ''
        for dx in GRID_DX:
            x = AXIS + (dx if facing != 'left' else 1 - dx)
            if y not in extent or y >= neck or not (extent[y][0] <= x <= extent[y][1]):
                row += '.'
            elif x in extent[y] or y == top:
                row += 'o'
            elif _skin(px[x, y]) or _highlight(px[x, y]) or y >= MOUTH_Y - 1:
                row += 's'
            else:
                row += str(min(9, max(0, int(10 * (_luma(px[x, y]) - lo) / (hi - lo + 1e-9)))))
        rows.append(row)
    return rows


FACE_DY, FACE_DX = range(-7, 4), range(-9, 8)  # the face window, relative to the left mouth pixel


def _role(c: RGB, skin: list[int], dy: int) -> str:
    """
    What a pixel of the face window is: 'o' outline or pupil, 'M' mouth, 'W' highlight,
    'S' lit skin, 'B' blush (skin with less green), 's' tan (jaw and neck shade), 'h' the rest
    (hair, hat, the brown of the eyes). Tan and light brown hair are the same colours, so tan
    is only read from the eye rows down.
    """
    if sum(c) < OUTLINE_MAX:
        return 'o'
    if _mouth(c):
        return 'M'
    if _highlight(c):
        return 'W'
    if _skin(c):
        return 'S' if c[1] >= skin[1] - 22 else 'B'
    if dy >= -4 and c[0] >= 150 and c[0] > c[1] > c[2] and c[0] - c[2] >= 60 and c[1] >= 90:
        return 's'
    return 'h'


def _face_grid(px, extent: dict[int, tuple[int, int]], facing: str, skin: list[int] | None) -> list[str]:
    """The face window as roles (see _role), mirrored to face right; '.' is outside the head."""
    skin = skin or [253, 215, 150]
    rows = []
    for dy in FACE_DY:
        y, row = MOUTH_Y + dy, ''
        for dx in FACE_DX:
            x = AXIS + (dx if facing != 'left' else 1 - dx)
            inside = y in extent and extent[y][0] <= x <= extent[y][1]
            row += _role(px[x, y], skin, dy) if inside else '.'
        rows.append(row)
    return rows


TORSO_DY = range(2, 11)   # whole figures: rows below the chin, relative to the mouth


def _figure_grid(px, extent: dict[int, tuple[int, int]], facing: str, skin: list[int] | None,
                 ys: list[int], split: float) -> list[str]:
    """
    Rows `ys` of a whole figure as roles, mirrored to face right: 'o' outline, 'S' skin,
    'B' blush or shaded skin, 'W' white, and for the clothes 'l' at or above the brightness
    `split` (the figure's median) and 'd' below it; '.' is outside the figure.
    """
    skin = skin or [253, 215, 150]
    rows = []
    for y in ys:
        row = ''
        for dx in FACE_DX:
            x = AXIS + (dx if facing != 'left' else 1 - dx)
            if y not in extent or not (extent[y][0] <= x <= extent[y][1]):
                row += '.'
                continue
            role = _role(px[x, y], skin, 0)
            row += role if role in 'oSBW' else ('B' if role in 'sM' else ('l' if _luma(px[x, y]) >= split else 'd'))
        rows.append(row)
    return rows


TOP_DY = range(3, 10)     # whole figures: the top (shirt, jacket), rows relative to the mouth


def _tone_grid(px, extent: dict[int, tuple[int, int]], facing: str, tones: list[dict] | None,
               dys: range, dxs: range, top: int | None = None, neck: int | None = None) -> list[str]:
    """
    Rows `dys` as tones, mirrored to face right: 'o' the 1 px rim and every outline-dark pixel
    of a body, 's' skin, 'W' white, and for the rest 'D', 'M' or 'L', the nearest of the three
    `tones` (see _tones); '.' is outside. With `top` and `neck` given the grid is a head: rows
    from the mouth's upper neighbour down count as skin, and dark pixels inside the rim are hair.
    """
    centres = [t['luma'] for t in tones] if tones else None
    head = top is not None
    rows = []
    for dy in dys:
        y, row = MOUTH_Y + dy, ''
        for dx in dxs:
            x = AXIS + (dx if facing != 'left' else 1 - dx)
            if y not in extent or (head and y >= neck) or not (extent[y][0] <= x <= extent[y][1]):
                row += '.'
            elif x in extent[y] or (head and y == top) or (not head and sum(px[x, y]) < OUTLINE_MAX):
                row += 'o'
            elif _skin(px[x, y]) or (head and y >= MOUTH_Y - 1):
                row += 's'
            elif _highlight(px[x, y]):
                row += 'W' if not head else 's'
            elif centres is None:
                row += 'M'
            else:
                row += 'DML'[min(range(3), key=lambda k: abs(_luma(px[x, y]) - centres[k]))]
        rows.append(row)
    return rows


def _hairline(px, extent: dict[int, tuple[int, int]], top: int) -> list[int]:
    """
    The cells where hair (or a hat) meets the face: inside the head above the mouth, not skin,
    with skin directly below or beside them. Returns [cells, cells in the outline colour]. In
    the surveyed heads about half of this line is the outline colour instead of a hair tone.
    """
    def skin(x: int, y: int) -> bool:
        return extent[y][0] < x < extent[y][1] and (_skin(px[x, y]) or _highlight(px[x, y]))

    cells = dark = 0
    for y in range(top + 1, MOUTH_Y):
        for x in range(extent[y][0] + 1, extent[y][1]):
            if skin(x, y) or not (skin(x, y + 1) or skin(x - 1, y) or skin(x + 1, y)):
                continue
            cells += 1
            dark += sum(px[x, y]) < OUTLINE_MAX
    return [cells, dark]


def _crown(component: set[tuple[int, int]]) -> list[int]:
    """
    The top edge of the head, read from the outline pixels themselves: for each column, left to
    right, the rows between the mouth and the topmost outline pixel above the eyes. The row
    extents cannot show the notch between two tufts; this can.
    """
    tops: dict[int, int] = {}
    for x, y in component:
        if y <= MOUTH_Y - 4:
            tops[x] = min(tops.get(x, y), y)
    lo = hi = AXIS
    while lo - 1 in tops:
        lo -= 1
    while hi + 1 in tops:
        hi += 1
    return [MOUTH_Y - tops[x] for x in range(lo, hi + 1)]


def _peaks(values: list[int]) -> int:
    """Runs of equal values that stand above both neighbours; the two ends do not count."""
    count, i = 0, 1
    while i < len(values) - 1:
        j = i
        while j + 1 < len(values) - 1 and values[j + 1] == values[i]:
            j += 1
        count += values[i] > values[i - 1] and values[i] > values[j + 1]
        i = j + 1
    return count


def tip_measures(record: dict) -> dict[str, int]:
    """
    Hair tips that break the head's silhouette:
      top tufts   peaks of the top edge (see _crown) without its two columns at either side,
                  which are the sides of the head; a plain dome has 1
      crown tips  rows above the eyes where the back edge stands out beyond the rows above and below
      nape tips   the same from the eyes down to the chin
    """
    back = {int(dy): pair[0] for dy, pair in record['profile'].items()}
    return {
        'top tufts': _peaks([0] + record['crown'][2:-2] + [0]),
        'crown tips': _peaks([back[dy] for dy in sorted(back) if dy <= -4]),
        'nape tips': _peaks([back[dy] for dy in sorted(back) if -5 <= dy <= 1]),
    }


def _turns(values: list[int]) -> int:
    """How often a sequence changes direction (steps of zero are skipped)."""
    steps = [b - a for a, b in zip(values, values[1:]) if b != a]
    return sum(1 for a, b in zip(steps, steps[1:]) if (a > 0) != (b > 0))


def hair_measures(grid: list[str]) -> dict[str, float]:
    """
    Shape and texture of the hair in a head's tone grid (see _tone_grid):
      outline turns  direction changes of the silhouette above the eyes: back edge, front edge
                     and top edge together. A smooth dome has 2; every spike or notch adds 2.
      hairline turns direction changes of the hairline over the face (lowest hair cell per column)
      hairline drop  rows between the highest and the lowest point of the hairline
      tone run       mean length of horizontal runs of one tone within the hair
      tone patches   connected patches of the light tone (4-neighbours)
      back hair      lowest row, relative to the mouth, with hair behind the face
    """
    rows = {dy: grid[i] for i, dy in enumerate(GRID_DY)}
    hair_rows = [dy for dy in GRID_DY if dy <= -4 and rows[dy].strip('.')]
    left = [len(rows[dy]) - len(rows[dy].lstrip('.')) for dy in hair_rows]
    right = [len(rows[dy].rstrip('.')) for dy in hair_rows]
    columns = [c for c in range(len(GRID_DX)) if any(rows[dy][c] != '.' for dy in hair_rows)]
    top_edge = [next(dy for dy in hair_rows if rows[dy][c] != '.') for c in columns]
    face_columns = [c for c, dx in enumerate(GRID_DX) if -4 <= dx <= 4]
    hairline = []
    for c in face_columns:
        hair = [dy for dy in GRID_DY if dy <= -4 and rows[dy][c] in 'DML']
        hairline.append(max(hair) if hair else min(hair_rows))
    runs, patches, seen = [], 0, set()
    for dy in hair_rows:
        run_tone, length = '', 0
        for ch in rows[dy] + '.':
            if ch == run_tone:
                length += 1
                continue
            if run_tone in ('D', 'M', 'L') and run_tone:
                runs.append(length)
            run_tone, length = ch, 1
    for i, dy in enumerate(GRID_DY):
        for c, ch in enumerate(grid[i]):
            if ch != 'L' or dy > -4 or (i, c) in seen:
                continue
            patches += 1
            stack = [(i, c)]
            while stack:
                a, b = stack.pop()
                if (a, b) in seen or not (0 <= a < len(grid) and 0 <= b < len(grid[0])) or grid[a][b] != 'L':
                    continue
                seen.add((a, b))
                stack += [(a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)]
    back = [dy for dy in GRID_DY for c, dx in enumerate(GRID_DX) if dx <= -3 and rows[dy][c] in 'DML' and dy <= 0]
    return {
        'outline turns': _turns(left) + _turns(right) + _turns(top_edge),
        'hairline turns': _turns(hairline),
        'hairline drop': max(hairline) - min(hairline),
        'tone run': round(sum(runs) / max(1, len(runs)), 2),
        'tone patches': patches,
        'back hair': max(back) if back else -9,
    }


def top_measures(record: dict) -> dict[str, float]:
    """Tone shares of a whole figure's top and how its lightest tone is laid out."""
    tones, grid = record.get('top_tones'), record.get('top')
    if not tones or not grid:
        return {}
    cloth = [ch for row in grid for ch in row if ch in 'DML']
    light_rows = [i for i, row in enumerate(grid) if 'L' in row]
    # Line art: outline-coloured cells inside the rim (lapels, jacket edges, arm seams, belts).
    inner = [ch for row in grid for ch in row.strip('.')[1:-1] if ch in 'oDML']
    return {
        'top line share': round(inner.count('o') / max(1, len(inner)), 2),
        'top dark share': tones[0]['share'], 'top mid share': tones[1]['share'], 'top light share': tones[2]['share'],
        'top mid/light luma': round(tones[1]['luma'] / max(1, tones[2]['luma']), 2),
        'top dark/light luma': round(tones[0]['luma'] / max(1, tones[2]['luma']), 2),
        'top light rows': len(light_rows),
        'top cloth cells': len(cloth),
    }


def hair_clusters(records: list[dict], k: int = 6) -> tuple[list[int], list[int]]:
    """
    Group the heads by silhouette (outside, rim, skin or hair per cell of the tone grid) with
    k-medoids. Returns the medoid index of each cluster, largest first, and each head's cluster.
    """
    def kinds(grid: list[str]) -> str:
        return ''.join('h' if ch in 'DML' else ch for row in grid for ch in row)

    flat = [kinds(r['hair_grid']) for r in records]
    n = len(flat)
    dist = [[sum(a != b for a, b in zip(flat[i], flat[j])) for j in range(n)] for i in range(n)]
    rng, best = random.Random(7), None
    for _ in range(30):
        medoids = rng.sample(range(n), k)
        for _ in range(30):
            assign = [min(range(k), key=lambda c: dist[i][medoids[c]]) for i in range(n)]
            moved = []
            for c in range(k):
                members = [i for i in range(n) if assign[i] == c]
                moved.append(min(members, key=lambda i: sum(dist[i][j] for j in members)) if members else medoids[c])
            if moved == medoids:
                break
            medoids = moved
        assign = [min(range(k), key=lambda c: dist[i][medoids[c]]) for i in range(n)]
        cost = sum(dist[i][medoids[assign[i]]] for i in range(n))
        if best is None or cost < best[0]:
            best = (cost, medoids, assign)
    _, medoids, assign = best
    order = sorted(range(k), key=lambda c: -assign.count(c))
    return [medoids[c] for c in order], [order.index(c) for c in assign]


def tone_model(grids: list[list[str]]) -> list[list[Counter]]:
    return [[Counter(grid[r][c] for grid in grids) for c in range(len(grids[0][0]))] for r in range(len(grids[0]))]


def _print_tone_model(model: list[list[Counter]], labels: list[int], example: list[str] | None = None) -> None:
    """Most common cell per row, then the share of the light and of the dark tone among the cloth or hair there, in tenths."""
    for i, (label, row) in enumerate(zip(labels, model)):
        n = sum(row[0].values())
        common, light, dark = '', '', ''
        for votes in row:
            inside = n - votes['.']
            toned = votes['D'] + votes['M'] + votes['L']
            if inside < n / 2:
                common, light, dark = common + '.', light + ' ', dark + ' '
                continue
            kind = max(('o', votes['o']), ('s', votes['s'] + votes['W']), ('h', toned), key=lambda kv: kv[1])[0]
            common += kind
            enough = toned >= max(3, n // 5)
            light += str(min(9, 10 * votes['L'] // toned)) if enough else ' '
            dark += str(min(9, 10 * votes['D'] // toned)) if enough else ' '
        print(f'  {label:+3d}  {common}   {light}   {dark}' + (f'   {example[i]}' if example else ''))


def _arms(px, full: dict[int, tuple[int, int]], facing: str) -> dict:
    """
    What each arm of a whole figure does, read from the skin near the silhouette's edge:
      raised  skin outside the head's columns on the rows from the eyes to the chin
      out     the hand ends at most 7 rows below the mouth and at least 2 px further out than
              the shoulder
      down    any other hand; `hand row` is the row below the mouth where it ends
      hidden  no skin near that edge (behind furniture, in a pocket, cut off)
    `width` is the figure's width on the row where the hands end when both arms are down.
    This is a rough reading: bare arms, held objects and furniture can mislead it.
    """
    feet, eye, shoulder = max(full), MOUTH_Y - 3, MOUTH_Y + 3
    result: dict = {}
    hand_rows = []
    for name, back in (('back', True), ('front', False)):
        left = (facing != 'left') == back  # the back of the head is on the left when facing right
        inward = 1 if left else -1

        def edge(y: int) -> int:
            return full[y][0] if left else full[y][1]

        def reach(y: int) -> int:
            return AXIS - full[y][0] if left else full[y][1] - (AXIS + 1)

        def skin_near(y: int, depth: int) -> bool:
            return any(_skin(px[edge(y) + inward * k, y]) for k in range(1, depth + 1))

        raised = any(y in full and reach(y) >= reach(eye) + 3 and skin_near(y, 3) for y in range(MOUTH_Y - 4, MOUTH_Y + 2))
        rows = [y for y in range(shoulder, feet - 2) if y in full and skin_near(y, 2)]
        if raised:
            result[name] = 'raised'
        elif not rows or shoulder not in full:
            result[name] = 'hidden'
        elif max(rows) - MOUTH_Y <= 7 and reach(max(rows)) - reach(shoulder) >= 2:
            result[name] = 'out'
        else:
            result[name] = 'down'
            hand_rows.append(max(rows))
    if len(hand_rows) == 2:
        result['hand row'] = max(hand_rows) - MOUTH_Y
        result['width'] = full[max(hand_rows)][1] - full[max(hand_rows)][0] + 1
    return result


def _band_row(cells: list[RGB]) -> bool:
    """A row of the dark band under the feet: one dark colour, grey or nearly black, all along."""
    lumas = sorted(_luma(c) for c in cells)
    median = lumas[len(lumas) // 2]
    even = sum(1 for c in cells if abs(_luma(c) - median) <= 22 and (max(c) - min(c) < 60 or _luma(c) < 60))
    return median < 110 and even >= 0.8 * len(cells)


def _band(px, full: dict[int, tuple[int, int]]) -> tuple[int, list[list[int]], int]:
    """
    The dark band a standing figure has under its feet: one to three rows of black or dark
    grey, at least 7 px wide and wider than the shoes; its last row may taper. Returns how
    many of the silhouette's last rows belong to it and the median colour of each band row
    from the top, counting the rows below the silhouette too (a soft grey row is often too
    light to join the outline), and the width of its widest row.
    """
    rows = []
    y = max(full)
    while len(rows) < 3 and y - 1 in full:
        cells = [px[x, y] for x in range(full[y][0], full[y][1] + 1)]
        if not _band_row(cells):
            break
        rows.insert(0, cells)
        y -= 1
    if not any(len(cells) >= 7 for cells in rows):
        rows = []
    colours = [_median_rgb(cells) for cells in rows]
    lo, hi = full[max(full)]
    below = []
    if hi - lo + 1 >= 7:
        for y in range(max(full) + 1, min(CELL_H, max(full) + 4)):
            cells = [px[x, y] for x in range(lo + 1, hi)]
            if not _band_row(cells):
                break
            below.append(_median_rgb(cells))
    if len(below) == 3:
        below = []  # three even dark rows are a dark floor, not a band
    return len(rows), colours + below, max([len(cells) for cells in rows] + [hi - lo - 1 if below else 0])


def _legs(px, full: dict[int, tuple[int, int]], facing: str, band: list[list[int]]) -> tuple[list[str], dict] | None:
    """
    Legs and shoes of a standing figure, read up from the feet row (the lowest row of the
    shoes; `full` ends there, `band` is what lies under it). Returns the rows from LEG_UP
    above the feet row down to it, centred on the feet and mirrored to face right
    ('o' outline, 's' skin, 'W' white, 'c' any other colour), and the measures: the widths
    of band, shoes and legs, how many rows the shoes and the legs take, what separates the
    legs, and the colours. None for a figure without a band (sitting, cut off, in the air).
    """
    def span(y: int) -> tuple[int, int]:
        a, b = full[y]
        return (a, b) if facing != 'left' else (CELL_W - 1 - b, CELL_W - 1 - a)

    def colour(mx: int, y: int) -> RGB:
        return px[mx if facing != 'left' else CELL_W - 1 - mx, y]

    feet = max(full)
    a, b = span(feet)
    if not band or feet - LEG_UP not in full or b - a + 1 < 6:
        return None
    centre = (a + b) // 2
    grid = []
    for y in range(feet - LEG_UP, feet + 1):
        m0, m1 = span(y)
        row = ''
        for dx in LEG_DX:
            mx = centre + dx
            if not m0 <= mx <= m1:
                row += '.'
                continue
            c = colour(mx, y)
            row += 'o' if sum(c) < OUTLINE_MAX else ('s' if _skin(c) else ('W' if _highlight(c) else 'c'))
        grid.append(row)
    # Widths from the feet row upwards. The legs are the narrowest rows; the rows from them
    # down to the feet are the shoes.
    widths = [span(y)[1] - span(y)[0] + 1 for y in range(feet, feet - LEG_UP, -1)]
    leg_width = min(widths)
    first = widths.index(leg_width)
    leg_rows = 0
    while first + leg_rows < len(widths) and widths[first + leg_rows] <= leg_width:
        leg_rows += 1

    def inner(i: int) -> list[RGB]:
        m0, m1 = span(feet - i)
        return [colour(mx, feet - i) for mx in range(m0 + 1, m1)]

    leg_px = [c for i in range(first, first + leg_rows) for c in inner(i)]
    shoe_px = [c for i in range(first) for c in inner(i) if sum(c) >= OUTLINE_MAX and not _skin(c)]
    cloth = [c for c in leg_px if sum(c) >= OUTLINE_MAX and not _skin(c)]
    lit = [c for c in leg_px if sum(c) >= OUTLINE_MAX]
    if any(sum(c) < OUTLINE_MAX for c in leg_px):
        gap = 'outline'
    elif lit and min(_luma(c) for c in lit) < 0.6 * sorted(_luma(c) for c in lit)[len(lit) // 2]:
        gap = 'shade'
    else:
        gap = 'none'
    shoe_lumas = sorted(_luma(c) for c in shoe_px)
    info = {
        'shoe width': widths[0], 'leg width': leg_width, 'shoe rows': first, 'leg rows': leg_rows, 'gap': gap,
        'band rows': len(band),
        'bare': round(sum(1 for c in lit if _skin(c)) / max(1, len(lit)), 2),
        'trouser': _median_rgb(cloth) if len(cloth) >= 4 else None,
        'shoe': _median_rgb(shoe_px) if len(shoe_px) >= 4 else None,
        'shoe contrast': round(shoe_lumas[len(shoe_lumas) // 5] / max(1, shoe_lumas[-1 - len(shoe_lumas) // 5]), 2)
        if len(shoe_px) >= 6 else None,
        'band': band,
    }
    return grid, info


def legs_summary(records: list[dict]) -> dict[str, tuple[float, float, float]]:
    """Quartiles of the leg measures (see _legs) over the standing figures."""
    infos = [r['legs_info'] for r in records if 'legs_info' in r]
    summary = {}
    for key in ('shoe width', 'leg width', 'shoe rows', 'leg rows', 'band rows', 'band wider', 'bare', 'shoe contrast'):
        summary[key] = _quartiles([i[key] for i in infos if i[key] is not None])
    summary['trouser luma'] = _quartiles([round(_luma(tuple(i['trouser']))) for i in infos if i['trouser']])
    summary['trouser sat'] = _quartiles([round(_saturation(tuple(i['trouser'])), 2) for i in infos if i['trouser']])
    summary['shoe luma'] = _quartiles([round(_luma(tuple(i['shoe']))) for i in infos if i['shoe']])
    summary['shoe sat'] = _quartiles([round(_saturation(tuple(i['shoe'])), 2) for i in infos if i['shoe']])
    return summary


def face_model(records: list[dict], key: str = 'face') -> list[list[Counter]]:
    """Per cell of the face window (or of the 'torso' or 'legs' grid): how many surveyed heads have each role there."""
    grids = [rec[key] for rec in records if key in rec]
    return [[Counter(grid[r][c] for grid in grids) for c in range(len(grids[0][0]))] for r in range(len(grids[0]))]


def typicality(face: list[str], model: list[list[Counter]], member: bool = False) -> float:
    """
    Mean share of the surveyed heads that have the same role as `face`, cell by cell. Cells
    that are outside the head in both `face` and most of the survey are skipped. `member`
    takes the head's own vote out when it is one of the surveyed heads.
    """
    total, cells = 0.0, 0
    for r, row in enumerate(face):
        for c, role in enumerate(row):
            votes = model[r][c]
            n = sum(votes.values())
            if role == '.' and votes['.'] > n / 2:
                continue
            total += (votes[role] - member) / (n - member)
            cells += 1
    return total / max(1, cells)


def rare_cells(face: list[str], model: list[list[Counter]], below: float = 0.1) -> list[str]:
    """Cells of `face` whose role fewer than `below` of the surveyed heads have there."""
    out = []
    for r, row in enumerate(face):
        for c, role in enumerate(row):
            votes = model[r][c]
            n = sum(votes.values())
            if votes[role] / n < below:
                common, count = votes.most_common(1)[0]
                out.append(f'({FACE_DX[c]:+d},{FACE_DY[r]:+d}) {role} {votes[role] / n:.0%}, usually {common} {count / n:.0%}')
    return out


def nearest(face: list[str], records: list[dict], k: int = 6) -> list[int]:
    """Indices of the k surveyed heads whose face window differs from `face` in the fewest cells."""
    def distance(other: list[str]) -> int:
        return sum(a != b for row, other_row in zip(face, other) for a, b in zip(row, other_row))
    return sorted(range(len(records)), key=lambda i: distance(records[i]['face']))[:k]


def head_model(records: list[dict]) -> dict[str, list[list[float]]]:
    """
    Per head cell, over all measured heads: `inside` the share of heads that cover the cell,
    `skin` the share of those where it is skin, `light` the mean brightness (0 to 1, within
    each head's own range) of the hair or hat there.
    """
    model = {'inside': [], 'skin': [], 'light': []}
    for r in range(len(GRID_DY)):
        inside_row, skin_row, light_row = [], [], []
        for c in range(len(GRID_DX)):
            cells = [rec['grid'][r][c] for rec in records]
            covered = [ch for ch in cells if ch != '.']
            hair = [int(ch) for ch in covered if ch.isdigit()]
            inside_row.append(round(len(covered) / len(cells), 2))
            skin_row.append(round(sum(1 for ch in covered if ch == 's') / max(1, len(covered)), 2))
            light_row.append(round(sum(hair) / len(hair) / 9, 2) if len(hair) >= 8 else -1)
        model['inside'].append(inside_row)
        model['skin'].append(skin_row)
        model['light'].append(light_row)
    return model


def _print_map(title: str, grid: list[list[float]], mask: list[list[float]]) -> None:
    print(f'{title}  (columns {GRID_DX.start:+d} to {GRID_DX.stop - 1:+d} from the mouth, facing right)')
    for dy, row, mask_row in zip(GRID_DY, grid, mask):
        cells = ''.join(' .' if m < 0.5 or v < 0 else f'{min(9, int(v * 10)):2d}' for v, m in zip(row, mask_row))
        print(f'  {dy:+3d} {cells}')


def _median_rgb(pixels: list[RGB]) -> list[int] | None:
    if not pixels:
        return None
    return [sorted(c[i] for c in pixels)[len(pixels) // 2] for i in range(3)]


def _luma(c: RGB) -> float:
    return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]


def _saturation(c: RGB) -> float:
    return 0.0 if max(c) == 0 else (max(c) - min(c)) / max(c)


def _tones(pixels: list[RGB]) -> list[dict] | None:
    """
    The three tones of a hair (or hat) area, dark to light: 1-D k-means on brightness.
    Each tone has its mean colour, brightness, saturation and its share of the pixels.
    """
    if len(pixels) < 12:
        return None
    lumas = sorted(_luma(c) for c in pixels)
    centres = [lumas[len(lumas) // 10], lumas[len(lumas) // 2], lumas[-1 - len(lumas) // 10]]
    groups: list[list[RGB]] = [[], [], []]
    for _ in range(8):
        groups = [[], [], []]
        for c in pixels:
            groups[min(range(3), key=lambda k: abs(_luma(c) - centres[k]))].append(c)
        centres = [sum(_luma(c) for c in g) / len(g) if g else centres[k] for k, g in enumerate(groups)]
    tones = []
    for g in groups:
        if not g:
            return None  # fewer than three tones: a flat hat or a tiny patch of hair
        mean = tuple(round(sum(c[i] for c in g) / len(g)) for i in range(3))
        tones.append({'rgb': mean, 'luma': round(_luma(mean)), 'sat': round(_saturation(mean), 2),
                      'share': round(len(g) / len(pixels), 2)})
    return tones


def _palette(pixels: list[RGB]) -> dict | None:
    """Brightness quartiles and median saturation of an area, e.g. the clothes."""
    if len(pixels) < 20:
        return None
    lumas = sorted(_luma(c) for c in pixels)
    sats = sorted(_saturation(c) for c in pixels)
    return {'dark': round(lumas[len(lumas) // 4]), 'luma': round(lumas[len(lumas) // 2]),
            'light': round(lumas[3 * len(lumas) // 4]), 'sat': round(sats[len(sats) // 2], 2)}


def contact_sheet(cells: list[Image.Image], path: Path, scale: int = 5, per_row: int = 16) -> None:
    rows = (len(cells) + per_row - 1) // per_row
    sheet = Image.new('RGB', (per_row * (CELL_W * scale + 4), rows * (CELL_H * scale + 4)), (255, 255, 255))
    draw = ImageDraw.Draw(sheet)
    for n, cell in enumerate(cells):
        x, y = (n % per_row) * (CELL_W * scale + 4), (n // per_row) * (CELL_H * scale + 4)
        sheet.paste(cell.resize((CELL_W * scale, CELL_H * scale), Image.NEAREST), (x, y))
        draw.rectangle([x, y, x + 20, y + 11], fill=(0, 0, 0))
        draw.text((x + 2, y), str(n), fill=(255, 255, 0))
    sheet.save(path)


def _strip_sheet(cells: list[Image.Image], path: Path, scale: int = 8, per_row: int = 8) -> None:
    """Like contact_sheet, for cells of any one size."""
    if not cells:
        return
    w, h = cells[0].size
    sheet = Image.new('RGB', (per_row * (w * scale + 4), ((len(cells) + per_row - 1) // per_row) * (h * scale + 4)),
                      (255, 255, 255))
    for n, cell in enumerate(cells):
        sheet.paste(cell.resize((w * scale, h * scale), Image.NEAREST),
                    ((n % per_row) * (w * scale + 4), (n // per_row) * (h * scale + 4)))
    sheet.save(path)


def _distribution(values: list[float], label: str) -> str:
    counts = Counter(values)
    parts = ' '.join(f'{v}:{counts[v]}' for v in sorted(counts))
    return f'{label:14s} median {statistics.median(values):g}  ({parts})'


def _median_profile(records: list[dict]) -> dict[int, tuple[float, float]]:
    rows: dict[int, list[list[int]]] = {}
    for r in records:
        for dy, pair in r['profile'].items():
            rows.setdefault(int(dy), []).append(pair)
    need = max(len(pairs) for pairs in rows.values()) * 0.25  # rows a fair share of figures have
    return {dy: (statistics.median(p[0] for p in pairs), statistics.median(p[1] for p in pairs))
            for dy, pairs in sorted(rows.items()) if len(pairs) >= need}


def _quartiles(values: list[float]) -> tuple[float, float, float]:
    values = sorted(values)
    return values[len(values) // 4], values[len(values) // 2], values[3 * len(values) // 4]


def hair_summary(records: list[dict]) -> dict[str, tuple[float, float, float]]:
    """
    Quartiles (25th, median, 75th) of the tone and shape measures of the hair area over
    `records`: pass the bare heads for hair and the heads with a hat for hats.
    """
    toned = [r['hair_tones'] for r in records if r.get('hair_tones')]
    summary = {}
    for k, name in enumerate(('dark', 'mid', 'light')):
        summary[f'hair {name} share'] = _quartiles([t[k]['share'] for t in toned])
        summary[f'hair {name} sat'] = _quartiles([t[k]['sat'] for t in toned])
    # Ramp steps as ratios, so that black and blond hair are comparable.
    summary['hair mid/light luma'] = _quartiles([round(t[1]['luma'] / max(1, t[2]['luma']), 2) for t in toned])
    summary['hair dark/light luma'] = _quartiles([round(t[0]['luma'] / max(1, t[2]['luma']), 2) for t in toned])
    shapes = [hair_measures(r['hair_grid']) for r in records]
    for key in shapes[0]:
        summary[key] = _quartiles([m[key] for m in shapes])
    summary['hairline dark'] = _quartiles([round(r['hairline'][1] / r['hairline'][0], 2) for r in records if r['hairline'][0]])
    return summary


def clothes_summary(records: list[dict]) -> dict[str, tuple[float, float, float]]:
    """Quartiles of the clothes, top, outline and skin measures over the surveyed figures."""
    clothed = [r['clothes'] for r in records if r.get('clothes')]
    summary = {}
    summary['clothes luma'] = _quartiles([c['luma'] for c in clothed])
    summary['clothes dark quarter'] = _quartiles([c['dark'] for c in clothed])
    summary['clothes light quarter'] = _quartiles([c['light'] for c in clothed])
    summary['clothes sat'] = _quartiles([c['sat'] for c in clothed])
    tops = [top_measures(r) for r in records]
    for key in dict.fromkeys(k for m in tops for k in m):
        summary[key] = _quartiles([m[key] for m in tops if key in m])
    summary['outline luma'] = _quartiles([round(_luma(tuple(r['outline']))) for r in records if r['outline']])
    for i, channel in enumerate('RGB'):
        summary[f'skin {channel}'] = _quartiles([r['skin'][i] for r in records if r['skin']])
    return summary


def hair_families(records: list[dict]) -> dict[str, dict]:
    """
    Hair (and hat) colours grouped by the hue of the mid tone: how common each family is and
    its median dark, mid and light colour. The HAIR ramps of character.py are these medians.
    """
    groups: dict[str, list[list[dict]]] = {}
    for record in records:
        tones = record.get('hair_tones')
        if not tones:
            continue
        hue, sat, _ = colorsys.rgb_to_hsv(*(v / 255 for v in tones[1]['rgb']))
        if sat < 0.25:
            family = 'black/grey'
        elif hue < 0.11 or hue > 0.95:
            family = 'brown/orange'
        elif hue < 0.2:
            family = 'yellow'
        elif hue < 0.45:
            family = 'green'
        elif hue < 0.72:
            family = 'blue'
        else:
            family = 'purple/pink'
        groups.setdefault(family, []).append(tones)
    total = sum(len(group) for group in groups.values())
    return {
        family: {
            'share': round(len(group) / total, 2),
            'ramp': ['#%02x%02x%02x' % tuple(_median_rgb([tuple(t[k]['rgb']) for t in group])) for k in range(3)],
        }
        for family, group in sorted(groups.items(), key=lambda item: -len(item[1]))
    }


def _hair_measures(record: dict) -> dict[str, float]:
    """One head's values for the measures of hair_summary."""
    out = {}
    tones = record.get('hair_tones')
    if tones:
        for k, name in enumerate(('dark', 'mid', 'light')):
            out[f'hair {name} share'] = tones[k]['share']
            out[f'hair {name} sat'] = tones[k]['sat']
        out['hair mid/light luma'] = round(tones[1]['luma'] / max(1, tones[2]['luma']), 2)
        out['hair dark/light luma'] = round(tones[0]['luma'] / max(1, tones[2]['luma']), 2)
    out |= hair_measures(record['hair_grid'])
    if record['hairline'][0]:
        out['hairline dark'] = round(record['hairline'][1] / record['hairline'][0], 2)
    return out


def _measure_sprite(kwargs: dict) -> dict | None:
    """
    Build a character of character.py on a plain floor and measure it like a surveyed figure.
    The floor is green so that it does not pass for skin where it shows inside the silhouette.
    The head is drawn with one outline colour: `measure` follows the outline from the crown
    by its darkness, and the edge in a hair's or hat's own colour (shading.rim_lines) is not
    always dark enough to follow, as it is not on the Pocket Academy 3 heads that have one.
    """
    from ..character import build_character
    from ..parts import OUTLINE

    sprite = build_character(**(kwargs | {'outline': OUTLINE}))
    scene = Image.new('RGBA', (CELL_W * 2, CELL_H * 2), (150, 200, 120, 255))
    scene.alpha_composite(sprite.to_image(scale=1), (CELL_W // 2, CELL_H // 2))
    scene = scene.convert('RGB')
    faces = find_faces(scene)
    return measure(scene, faces[0]) if len(faces) == 1 else None


def _arm_label(arms: dict) -> str:
    return f"{arms['back']}/{arms['front']}"


def arm_report(records: list[dict]) -> None:
    """Arm poses and the width at the hands of the whole figures."""
    whole = [r for r in records if 'arms' in r]
    standing = [r for r in whole if 'legs_info' in r]
    print('arms (back/front) of the whole figures, most common first:')
    for label, group in ((f'all {len(whole)}', whole), (f'the {len(standing)} standing', standing)):
        counts = Counter(_arm_label(r['arms']) for r in group).most_common()
        print(f'  {label:16s}' + '  '.join(f'{pose} {n}' for pose, n in counts))
    any_arm = {state: sum(1 for r in standing if state in (r['arms']['back'], r['arms']['front'])) for state in ('out', 'raised')}
    both_down = [r for r in standing if 'width' in r['arms']]
    print(f"  standing: both arms down {len(both_down)}, an arm out {any_arm['out']}, an arm raised {any_arm['raised']}")
    print(_distribution([r['arms']['hand row'] for r in both_down], '  hand row, both down'))
    print(_distribution([r['arms']['width'] for r in both_down], '  width at the hands  '))
    widths = [r['arms']['width'] for r in both_down]
    print(f'  width shares: 11 or less {sum(1 for w in widths if w <= 11) / len(widths):.0%}, '
          f'12 to 14 {sum(1 for w in widths if 12 <= w <= 14) / len(widths):.0%}, '
          f'15 or more {sum(1 for w in widths if w >= 15) / len(widths):.0%}')


def check_originals(records: list[dict]) -> None:
    """
    Where the heads of character.py's original characters fall among the surveyed heads. What is
    below the neck is not read here (see the module docstring); study/replica.py checks it.
    """
    from ..character import HEADS, ORIGINAL_CHARACTERS

    surveyed = {
        'head_rows': sorted(r['head_rows'] for r in records),
        'head_width': sorted(r['head_width'] for r in records),
        'face_width': sorted(r['face_width'] for r in records),
    }
    ranges = {key: (values[len(values) // 10], values[-1 - len(values) // 10]) for key, values in surveyed.items()}
    print('heads of the original characters against the surveyed 10th to 90th percentile range '
          '(below the neck: python3 -m kairopixel.study.replica):')
    print('  ' + ' ' * 18 + '  '.join(f'{key} {lo}-{hi}' for key, (lo, hi) in ranges.items()))
    outlines: dict[str, dict[str, float]] = {}
    face_grids: dict[str, list[str]] = {}
    hair_values: dict[str, dict[str, float]] = {}
    hat_values: dict[str, dict[str, float]] = {}
    heads: dict[str, dict] = {}
    for name, kwargs in ORIGINAL_CHARACTERS.items():
        head = _measure_sprite(kwargs)
        if head is None:
            print(f'  {name:18s}not recognised as a surveyed-style face')
            continue
        cells = []
        for key, (lo, hi) in ranges.items():
            cells.append(f'{head[key]:{len(key) + 2}d}{" " if lo <= head[key] <= hi else "!"}' + ' ' * (len(f'{lo}-{hi}') - 2))
        print(f'  {name:18s}' + '  '.join(cells))
        if head.get('outline'):
            outlines[name] = {'outline luma': round(_luma(tuple(head['outline'])))}
        (hat_values if HEADS[kwargs['head']].hat else hair_values)[name] = _hair_measures(head)
        heads[name] = head
        face_grids[name] = head['face']

    model = face_model(records)
    own = sorted(typicality(r['face'], model, member=True) for r in records)
    print('face typicality (mean share of surveyed heads with the same role in each cell of the face window):')
    print(f'  surveyed heads     10th {own[len(own) // 10]:.2f}  25th {own[len(own) // 4]:.2f}  '
          f'median {own[len(own) // 2]:.2f}  75th {own[3 * len(own) // 4]:.2f}')
    for name, face in face_grids.items():
        score = typicality(face, model)
        rank = sum(1 for v in own if v < score) / len(own)
        print(f'  {name:18s} {score:.2f}  above {rank:.0%} of the surveyed heads')
        for line in rare_cells(face, model):
            print(f'      {line}')
    bare = [r for r in records if r.get('headwear', 'none') == 'none']
    hatted = [r for r in records if r.get('headwear') == 'hat']
    # Hair tips are counts of 0, 1 or 2, so shares say more than quartiles: the cast as a
    # whole should have tips about as often as the surveyed heads, not every head.
    tips = [tip_measures(r) for r in bare]
    cast = {name: tip_measures(heads[name]) for name in hair_values}
    print(f'hair tips of the {len(bare)} bare heads, then of the {len(cast)} original bare heads:')
    for label, test in (
        ('two or more top tufts', lambda m: m['top tufts'] >= 2),
        ('a tip at the back of the crown', lambda m: m['crown tips'] >= 1),
        ('a tip at the nape', lambda m: m['nape tips'] >= 1),
        ('none of these (a plain dome)', lambda m: m['top tufts'] < 2 and not m['crown tips'] and not m['nape tips']),
    ):
        have = [name for name, m in cast.items() if test(m)]
        print(f'  {label:32s}{sum(1 for m in tips if test(m)) / len(tips):4.0%}   '
              f'{len(have)} of {len(cast)}' + (f' ({", ".join(have)})' if have else ''))
    for title, summary, values in (
        (f'hair of the {len(bare)} bare heads', hair_summary(bare), hair_values),
        (f'hats of the {len(hatted)} heads with one (the same measures over the hat and the hair below it)',
         hair_summary(hatted), hat_values),
        # Only the outline colour is read from a head; the rest of these two are surveyed figures alone.
        ('clothes, tops, outline and skin', clothes_summary(records), outlines),
        (f'legs and shoes of the {sum(1 for r in records if "legs_info" in r)} standing figures',
         legs_summary(records), {}),
    ):
        names = list(values)
        print(f'{title}, surveyed quartiles (25th / median / 75th)'
              + (', then each original; ! is outside the quartiles:' if names else ':'))
        print('  ' + ' ' * 24 + 'surveyed            ' + '  '.join(f'{n[:11]:>11s}' for n in names))
        for key, (lo, mid, hi) in summary.items():
            if key.startswith('skin') or not any(key in values[n] for n in names):
                print(f'  {key:24s}{lo:g} / {mid:g} / {hi:g}')
                continue
            cells = []
            for n in names:
                v = values[n].get(key)
                cells.append(f'{"-":>11s}' if v is None else f'{v:>10g}{" " if lo <= v <= hi else "!"}')
            print(f'  {key:24s}{f"{lo:g} / {mid:g} / {hi:g}":20s}' + '  '.join(cells))
    for name, head in heads.items():
        print(f'  {name}: hair tones')
        for row in head['hair_grid'][:len(GRID_DY) - 3]:
            print(f'      {row}')


def run() -> None:
    out_dir = CACHE / 'survey'
    out_dir.mkdir(exist_ok=True)
    records, cells, unmeasured, found = [], [], [], 0
    for path in sorted(CACHE.glob('*/*.native.png')):
        native = Image.open(path).convert('RGB')
        for face in find_faces(native):
            found += 1
            record = measure(native, face)
            if record:
                x0, y0, w, h = record['box']
                records.append(record | {'game': path.parent.name, 'shot': int(path.name.split('.')[0])})
                cells.append(native.crop((x0, y0, x0 + w, y0 + h)))
            else:
                x0, y0 = max(0, face[0] - AXIS), max(0, face[1] - MOUTH_Y)
                unmeasured.append(native.crop((x0, y0, x0 + CELL_W, y0 + CELL_H)))
    matched = 0
    for record in records:
        label = HEADWEAR.get((record['game'], record['shot'], record['box'][0], record['box'][1]))
        record['headwear'] = label or 'none'
        matched += label is not None
    (out_dir / 'characters.json').write_text(json.dumps(records))
    for old in out_dir.glob('*-*.png'):
        old.unlink()
    for name, group in (('measured', cells), ('unmeasured', unmeasured)):
        for n in range(0, len(group), 160):
            contact_sheet(group[n:n + 160], out_dir / f'{name}-{n // 160}.png')

    games = Counter(r['game'] for r in records)
    whole = [r for r in records if 'height' in r]
    print(f'{found} faces found; {len(records)} heads measured, {len(whole)} of them with a whole figure; {len(games)} games')
    wear = Counter(r['headwear'] for r in records)
    print(f"headwear: {wear['none']} bare heads, {wear['hat']} hats, {wear['other']} left out; "
          f'{matched} of {len(HEADWEAR)} labels matched a head')
    for key, label in (('head_rows', 'head rows'), ('head_width', 'head width'), ('face_width', 'eye-row width'),
                       ('eye_rows', 'eye rows')):
        print(_distribution([r[key] for r in records], label))
    print(f'below the neck, the {len(whole)} whole figures only: those whose dark outline runs unbroken from head to '
          'feet, which leaves out the outfits drawn with other line colours (see the module docstring)')
    print(_distribution([r['height'] for r in whole], 'height'))
    print(_distribution([r['body_width'] for r in whole], 'body width'))
    print(_distribution([r['head_width'] - r['body_width'] for r in whole], 'head - body'))
    print(_distribution([round(r['head_rows'] / r['height'], 2) for r in whole], 'head share'))
    print('facing        ', dict(Counter(r['facing'] for r in records)))
    print('median silhouette, rows from the mouth (back of head | face side), all facing right:')
    for dy, (back, front) in _median_profile(records).items():
        print(f'  {dy:+3d}  {back:4.1f} | {front:4.1f}   ' + '#' * round(back) + '::' + '#' * round(front))
    model = head_model(records)
    (out_dir / 'head-model.json').write_text(json.dumps(model))
    _print_map('skin share, in tenths', model['skin'], model['inside'])
    _print_map('hair brightness, in tenths', model['light'], model['inside'])
    cell_votes = face_model(records)
    print(f'most common role per cell of the face window (columns {FACE_DX.start:+d} to {FACE_DX.stop - 1:+d} from the mouth), '
          'and the share of heads that have it, in tenths:')
    for dy, row in zip(FACE_DY, cell_votes):
        modes = [votes.most_common(1)[0] for votes in row]
        print(f'  {dy:+3d}  ' + ''.join(role for role, _ in modes) + '   '
              + ''.join(str(min(9, 10 * count // len(records))) for _, count in modes))
    print('most common role per cell, torso of the whole figures, rows from the mouth '
          '(o outline, S skin, B shaded skin, W white, l/d lighter/darker clothes):')
    for label, row in zip(TORSO_DY, face_model(records, 'torso')):
        n = sum(row[0].values())
        modes = [votes.most_common(1)[0] for votes in row]
        print(f'  {label:+3d}  ' + ''.join(role for role, _ in modes) + '   '
              + ''.join(str(min(9, 10 * count // n)) for _, count in modes))
    bare = [i for i, r in enumerate(records) if r['headwear'] == 'none']
    hatted = [i for i, r in enumerate(records) if r['headwear'] == 'hat']
    medoids, assign = hair_clusters([records[i] for i in bare])
    print('hairstyles by silhouette: per cluster the most common cell (o rim, s skin, h hair), the share of the light '
          'tone and of the dark tone in the hair there in tenths, and the cluster\'s medoid head:')
    for c, medoid in enumerate(medoids):
        members = [bare[i] for i in range(len(bare)) if assign[i] == c]
        print(f'  cluster {c}: {len(members)} heads, medoid {records[bare[medoid]]["game"]}')
        _print_tone_model(tone_model([records[i]['hair_grid'] for i in members]), list(GRID_DY),
                          records[bare[medoid]]['hair_grid'])
        contact_sheet([cells[i] for i in members], out_dir / f'hairstyle-{c}.png', scale=6, per_row=10)
    print(f'hats, {len(hatted)} heads: most common cell, light share, dark share (hat and hair are not told apart):')
    _print_tone_model(tone_model([records[i]['hair_grid'] for i in hatted]), list(GRID_DY))
    contact_sheet([cells[i] for i in hatted], out_dir / 'hats-0.png', scale=6, per_row=10)
    standing = [i for i, r in enumerate(records) if 'legs_info' in r]
    infos = [records[i]['legs_info'] for i in standing]
    print(f'legs of {len(standing)} standing figures, rows up from the feet, columns from their centre: '
          'most common cell (o outline, s skin, W white, c colour) and the share that has it, in tenths:')
    for label, row in zip(range(-LEG_UP, 1), face_model(records, 'legs')):
        modes = [votes.most_common(1)[0] for votes in row]
        print(f'  {label:+3d}  ' + ''.join(role for role, _ in modes) + '   '
              + ''.join(str(min(9, 10 * count // len(standing))) for _, count in modes))
    print('  between the legs:', dict(Counter(i['gap'] for i in infos)),
          ' band rows under the feet:', dict(sorted(Counter(len(i['band']) for i in infos).items())))
    for n in range(3):
        row = [tuple(i['band'][n]) for i in infos if len(i['band']) > n]
        if row:
            print(f'  band row {n + 1}: {len(row)} figures, median colour {_median_rgb(row)}, '
                  f'luma quartiles {_quartiles([round(_luma(c)) for c in row])}')
    leg_cells = []
    for i in standing:
        x0, y0, w, h = records[i]['box']
        feet = MOUTH_Y + max(int(dy) for dy in records[i]['profile'])
        leg_cells.append(cells[i].crop((0, feet - 10, CELL_W, feet + 4)))
    _strip_sheet(leg_cells, out_dir / 'legs-0.png')
    tops = [r['top'] for r in records if r.get('top_tones')]
    print(f'tops of {len(tops)} whole figures with three tones, rows from the mouth: most common cell, light share, dark share:')
    _print_tone_model(tone_model(tops), list(TOP_DY))
    print('hair colour families (share of the bare heads; median dark, mid, light):')
    for family, info in hair_families([records[i] for i in bare]).items():
        print(f"  {family:14s}{info['share']:4.0%}  " + '  '.join(info['ramp']))
    arm_report(records)
    check_originals(records)
    print(f'sheets: {out_dir}')


if __name__ == '__main__':
    run()
