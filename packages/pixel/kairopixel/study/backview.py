"""
Back-view survey: measure the characters that walk or stand facing away from the camera.

survey.py finds characters by their face, so it never sees these. A standing figure also has
a dark band under its feet (see survey._band); scanning the cached 1x native grids for bands
with no face above them, and picking the back views among the hits by eye, gave BACK_FIGURES.
`measure` cuts the figure above each band and reads:

  - the silhouette: height to the feet, head rows, head and body width
  - the cheek: the skin inside the head, which lies on the side the figure faces, as the
    columns it takes on each row counted from the top of the head
  - the hair's share of the head and whether a mouth pixel shows
  - which side is the near one: the width of each arm (from the silhouette's edge to the seam)
    and of each leg and shoe (either side of the gap between them)

The same side measures are taken on survey.py's front views, turned to face down-left, to
show that a back view is the mirror image of a front view from the neck down.

`run` prints the distributions, checks character.py's back views against them and writes
.ref-cache/survey/backs-0.png (the figures, turned to face up-left).

Usage:
    python3 -m kairopixel.study.native_grid fetch-all
    python3 -m kairopixel.study.backview
"""

from __future__ import annotations
import statistics
from PIL import Image

from . import survey
from .native_grid import CACHE

# (game, shot, band left, band right, band row): the black row of the band under the feet.
BACK_FIGURES: tuple[tuple[str, int, int, int, int], ...] = (
    ('basketball-club-story', 2, 190, 198, 103),
    ('forest-camp-story', 2, 278, 290, 98),
    ('hot-springs-story', 0, 309, 321, 46),
    ('hot-springs-story', 0, 159, 167, 61),
    ('hot-springs-story', 0, 166, 178, 77),
    ('hot-springs-story', 0, 412, 422, 175),
    ('hot-springs-story', 0, 217, 227, 222),
    ('hot-springs-story', 0, 159, 174, 224),
    ('hot-springs-story', 3, 241, 257, 160),
    ('hot-springs-story-2', 0, 24, 34, 65),
    ('hot-springs-story-2', 3, 220, 233, 125),
    ('hot-springs-story-2', 3, 320, 332, 142),
    ('mega-mall-story-2', 0, 75, 87, 210),
    ('ninja-village', 0, 79, 92, 113),
    ('pocket-academy-3', 1, 341, 353, 180),
    ('pocket-arcade-story', 0, 221, 234, 54),
    ('pocket-arcade-story', 0, 198, 211, 195),
    ('pocket-arcade-story', 2, 324, 338, 135),
    ('pocket-arcade-story', 3, 357, 370, 189),
    ('pocket-clothier', 0, 192, 206, 105),
    ('pocket-clothier', 0, 270, 283, 156),
    ('pocket-clothier', 2, 204, 218, 69),
    ('pocket-clothier', 2, 101, 115, 84),
    ('pocket-harvest', 0, 189, 201, 185),
    ('the-ramen-sensei', 3, 193, 205, 56),
    ('the-ramen-sensei', 8, 76, 88, 60),
    ('the-sushi-spinnery', 0, 328, 340, 104),
    ('the-sushi-spinnery', 4, 327, 339, 110),
    ('the-sushi-spinnery', 4, 409, 422, 168),
    ('the-sushi-spinnery', 7, 100, 112, 194),
    ('the-sushi-spinnery', 8, 326, 338, 218),
    ('world-cruise-story', 0, 206, 216, 167),
    ('world-cruise-story', 3, 35, 44, 137),
)
CELL_W, CELL_H = survey.CELL_W, survey.CELL_H
BAND_Y = CELL_H - 4  # the band's black row inside a cell


def cell(game: str, shot: int, x0: int, x1: int, y: int) -> Image.Image:
    """The 32x40 crop above a band, centred on it."""
    native = Image.open(CACHE / game / f'{shot}.native.png').convert('RGB')
    left = (x0 + x1) // 2 - CELL_W // 2
    return native.crop((left, y - BAND_Y, left + CELL_W, y - BAND_Y + CELL_H))


REACH = 9  # columns either side of the band's centre that can belong to the figure


def silhouette(image: Image.Image, reach: int = REACH) -> dict[int, tuple[int, int]] | None:
    """
    Row -> (left, right) of the figure standing on the band of a cell. The outline is followed
    up from the band, but only within `reach` columns of its centre: half of these figures touch
    a neighbour or dark furniture, and survey.py's whole-cell rule would drop them. None when
    the outline has a gap or runs on above a figure's height.
    """
    clipped = image.copy()
    for x in list(range(CELL_W // 2 - reach)) + list(range(CELL_W // 2 + reach + 1, CELL_W)):
        for y in range(CELL_H):
            clipped.putpixel((x, y), (255, 255, 255))
    for x in range(CELL_W):
        for y in range(BAND_Y - 32):
            clipped.putpixel((x, y), (255, 255, 255))
    seeds = [(x, y) for y in (BAND_Y, BAND_Y - 1) for x in range(CELL_W // 2 - 3, CELL_W // 2 + 4)]
    component = survey._outline_component(clipped.load(), seeds, max_y=BAND_Y)
    rows: dict[int, list[int]] = {}
    for x, y in component:
        rows.setdefault(y, []).append(x)
    if not rows or len(rows) != max(rows) - min(rows) + 1 or min(rows) == BAND_Y - 32:
        return None
    return {y: (min(xs), max(xs)) for y, xs in rows.items()}


def _largest_patch(cells: set[tuple[int, int]]) -> list[tuple[int, int]]:
    """The largest 4-connected group of `cells`: the cheek, without stray light pixels in the hair."""
    best: list[tuple[int, int]] = []
    left = set(cells)
    while left:
        stack, patch = [left.pop()], []
        while stack:
            x, y = stack.pop()
            patch.append((x, y))
            for p in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if p in left:
                    left.remove(p)
                    stack.append(p)
        if len(patch) > len(best):
            best = patch
    return best


def _arm(px, extent: dict[int, tuple[int, int]], rows: range, side: int) -> float | None:
    """Median width of an arm: the cells between the silhouette's edge and the first outline-coloured cell inside it."""
    widths = []
    for y in rows:
        if y not in extent:
            continue
        lo, hi = extent[y]
        xs = range(lo + 1, lo + 6) if side < 0 else range(hi - 1, hi - 6, -1)
        n = next((k for k, x in enumerate(xs) if sum(px[x, y]) < survey.OUTLINE_MAX), None)
        if n is not None and 1 <= n <= 4:
            widths.append(n)
    return statistics.median(widths) if len(widths) >= 2 else None


def _halves(px, extent: dict[int, tuple[int, int]], y: int) -> tuple[int, int] | None:
    """
    Widths left and right of the dark gap on a row of the legs or shoes. None when the row has
    no single gap to read: dark trousers, a skirt, a stride.
    """
    lo, hi = extent[y]
    inner = [sum(px[x, y]) < survey.OUTLINE_MAX for x in range(lo + 1, hi)]
    runs = [n for n in range(len(inner)) if inner[n] and (n == 0 or not inner[n - 1])]
    if len(runs) != 1 or inner.count(True) > 2:
        return None
    left = runs[0]
    return left, len(inner) - left - inner.count(True)


def side_measures(px, extent: dict[int, tuple[int, int]], neck: int, feet: int) -> dict:
    """Arm, leg and shoe widths on the left and on the right of a figure whose feet row is `feet`."""
    return {
        'arm': (_arm(px, extent, range(neck + 4, neck + 7), -1), _arm(px, extent, range(neck + 4, neck + 7), 1)),
        'leg': _halves(px, extent, feet - 2) if feet - 2 in extent else None,
        'shoe': _halves(px, extent, feet),
    }


def _wider(pairs: list[tuple | None]) -> str:
    read = [p for p in pairs if p and None not in p]
    left, right = sum(1 for a, b in read if a > b), sum(1 for a, b in read if a < b)
    return f'left wider {left}, equal {len(read) - left - right}, right wider {right} (of {len(read)} that can be read)'


def front_sides() -> list[dict]:
    """side_measures of survey.py's standing front views, each turned to face down-left."""
    import json

    path = CACHE / 'survey' / 'characters.json'
    if not path.exists():
        return []
    out = []
    for record in json.loads(path.read_text()):
        if not record.get('legs') or record['facing'] == 'front':
            continue
        x0, y0 = record['box'][:2]
        image = Image.open(CACHE / record['game'] / f'{record["shot"]}.native.png').convert('RGB').crop((x0, y0, x0 + CELL_W, y0 + CELL_H))
        px = image.load()
        seeds = [(survey.AXIS, y) for y in range(survey.MOUTH_Y - 14, survey.MOUTH_Y - 4) if sum(px[survey.AXIS, y]) < survey.OUTLINE_MAX]
        full = survey._extent(survey._outline_component(px, seeds))
        if not full:
            continue
        for _ in range(survey._band(px, full)[0]):
            del full[max(full)]
        neck = min(full) + record['head_rows']
        if record['facing'] == 'right':
            image = image.transpose(Image.FLIP_LEFT_RIGHT)
            full = {y: (CELL_W - 1 - hi, CELL_W - 1 - lo) for y, (lo, hi) in full.items()}
        out.append(side_measures(image.load(), full, neck, max(full)))
    return out


def measure(image: Image.Image, reach: int = REACH, extent: dict[int, tuple[int, int]] | None = None) -> dict | None:
    """
    Measures of one back view; the cell is mirrored first if the figure faces up-right.
    `extent` is the figure's silhouette when it is known, as it is for a sprite of our own;
    otherwise it is traced along the outline (see silhouette).
    """
    extent = extent or silhouette(image, reach)
    if extent is None:
        return None
    px = image.load()
    top = min(extent)
    if BAND_Y - top < 18:
        return None  # only the feet were found
    width = {y: hi - lo + 1 for y, (lo, hi) in extent.items()}
    # The neck: the narrowest row 9 to 14 rows below the top of the head.
    neck = min((y for y in range(top + 9, top + 15) if y in width), key=lambda y: (width[y], -y))
    skin = _largest_patch({(x, y) for y in range(top, neck + 1) for x in range(extent[y][0], extent[y][1] + 1)
                           if survey._skin(px[x, y])})
    if len(skin) < 4:
        return None
    head_lo = min(extent[y][0] for y in range(top, neck))
    head_hi = max(extent[y][1] for y in range(top, neck))
    centre = (head_lo + head_hi) / 2
    if statistics.mean(x for x, _ in skin) > centre:  # faces up-right: turn it to face up-left
        flipped = {y: (CELL_W - 1 - hi, CELL_W - 1 - lo) for y, (lo, hi) in extent.items()}
        return measure(image.transpose(Image.FLIP_LEFT_RIGHT), reach, flipped)
    cheek = {}
    for y in range(top, neck + 1):
        xs = [x for x, sy in skin if sy == y]
        if xs:
            cheek[y - top] = (min(xs) - head_lo, max(xs) - head_lo, len(xs))
    inside = [px[x, y] for y in range(top + 1, neck) for x in range(extent[y][0] + 1, extent[y][1])]
    hair = [c for c in inside if not survey._skin(c) and not survey._mouth(c)]
    body_rows = [y for y in range(neck + 1, BAND_Y) if y in width]
    if len(body_rows) < 9:
        return None  # the head could not be told from the body
    hands = [(x, y) for y in body_rows[3:9] for x in range(extent[y][0], extent[y][1] + 1) if survey._skin(px[x, y])]
    back = []
    for y in body_rows[1:8]:
        lo, hi = extent[y]
        back.append([px[x, y] for x in range(lo + 3, hi - 2) if not survey._skin(px[x, y])])
    return {
        'image': image,
        'height': BAND_Y - top,
        'head_rows': neck - top,
        'head_width': head_hi - head_lo + 1,
        'body_width': max(width[y] for y in body_rows[2:8]),
        'cheek': cheek,
        'cheek_cells': len(skin),
        'cheek_rows': len(cheek),
        'cheek_first_row': min(cheek),
        'cheek_width': max(n for _, _, n in cheek.values()),
        'cheek_reach': max(hi for _, hi, _ in cheek.values()) + 1,  # columns from the head's facing edge
        'mouth': sum(1 for y in range(top, neck + 1) for x in range(extent[y][0], extent[y][1] + 1) if survey._mouth(px[x, y])),
        'hair_share': len(hair) / max(1, len(inside)),
        'hands': len({x < CELL_W // 2 for x, _ in hands}),
        'sides': side_measures(px, extent, neck, BAND_Y - 1),
        'back_line': sum(1 for row in back for c in row if sum(c) < survey.OUTLINE_MAX) / max(1, sum(len(row) for row in back)),
    }


def _row(values: list[float], label: str) -> str:
    q1, median, q3 = survey._quartiles(values)
    return f'  {label:18s} median {median:5.2f}  quartiles {q1:5.2f}-{q3:5.2f}  range {min(values):.2f}-{max(values):.2f}'


KEYS = ('height', 'head_rows', 'head_width', 'body_width', 'cheek_cells', 'cheek_rows', 'cheek_first_row',
        'cheek_width', 'cheek_reach', 'hair_share', 'back_line')
# What check_originals compares: the head. The measured figures are those whose dark outline
# runs unbroken up from the band, a subset that leaves out outfits drawn with other line
# colours (see survey.py), so their bodies say little about ours; replica.py checks those.
HEAD_KEYS = ('head_rows', 'head_width', 'cheek_cells', 'cheek_rows', 'cheek_first_row', 'cheek_width', 'cheek_reach',
             'hair_share')


def check_originals(records: list[dict]) -> None:
    """Where the heads of character.py's back views fall among the measured ones."""
    from ..character import ORIGINAL_CHARACTERS, build_character

    print('\nheads of the original back views (value, and * when outside the measured range; '
          'below the neck: python3 -m kairopixel.study.replica):')
    for name, kwargs in ORIGINAL_CHARACTERS.items():
        sprite = build_character(**(kwargs | {'view': 'back', 'facing': 'left'}))
        image = Image.new('RGB', (CELL_W, CELL_H), (60, 200, 90))
        opaque = [(x, y) for (x, y), col in sprite.grid.items() if col[3] == 255]
        # The band's black row is the second to last row of the sprite.
        foot_y = max(y for _, y in opaque) - 1
        xs = [x for x, y in opaque if y == foot_y]
        dx, dy = CELL_W // 2 - (min(xs) + max(xs)) // 2, BAND_Y - foot_y
        for (x, y), col in sprite.grid.items():
            if col[3] == 255 and 0 <= x + dx < CELL_W and 0 <= y + dy < CELL_H:
                image.putpixel((x + dx, y + dy), col[:3])
        # The sprite's own silhouette: its outline is not dark all the way down (the hands'
        # line is red-brown), so tracing it would stop at the hands.
        rows: dict[int, list[int]] = {}
        for x, y in opaque:
            if y + dy <= BAND_Y:
                rows.setdefault(y + dy, []).append(x + dx)
        record = measure(image, extent={y: (min(xs), max(xs)) for y, xs in rows.items()})
        if record is None:
            print(f'  {name:18s} could not be measured')
            continue
        cells = []
        for key in HEAD_KEYS:
            values = [r[key] for r in records]
            mark = '*' if not min(values) <= record[key] <= max(values) else ''
            cells.append(f'{key} {record[key]:.2f}{mark}' if isinstance(record[key], float) else f'{key} {record[key]}{mark}')
        print(f'  {name:18s} ' + '  '.join(cells))


def run() -> None:
    records = []
    for figure in BACK_FIGURES:
        if not (CACHE / figure[0] / f'{figure[1]}.native.png').exists():
            print(f'missing {figure[0]} {figure[1]}; run: python3 -m kairopixel.study.native_grid fetch-all')
            continue
        record = measure(cell(*figure))
        if record:
            records.append(record)
    print(f'{len(records)} of {len(BACK_FIGURES)} back views measured (the rest merge with their surroundings)')
    for key in KEYS:
        print(_row([r[key] for r in records], key))
    print(f'  a mouth pixel shows on {sum(1 for r in records if r["mouth"])} of {len(records)}')
    print(f'  both hands show on {sum(1 for r in records if r["hands"] == 2)}, one on {sum(1 for r in records if r["hands"] == 1)}')
    print('\ncheek, by row from the top of the head: share of figures with skin there, median first and last column')
    for row in range(14):
        hits = [r['cheek'][row] for r in records if row in r['cheek']]
        if len(hits) >= 3:
            print(f'  row {row:2d}  {len(hits) / len(records):4.0%}  columns {statistics.median(h[0] for h in hits):.0f}-{statistics.median(h[1] for h in hits):.0f}')
    print('\nwhich side is wider, figures facing up-left (back) and down-left (front):')
    fronts = front_sides()
    for key in ('arm', 'leg', 'shoe'):
        print(f'  {key:5s} back:  {_wider([r["sides"][key] for r in records])}')
        print(f'  {key:5s} front: {_wider([r[key] for r in fronts])}')
    out = CACHE / 'survey'
    out.mkdir(exist_ok=True)
    survey.contact_sheet([r['image'] for r in records], out / 'backs-0.png', scale=6, per_row=11)
    print(f'\nsheet: {out / "backs-0.png"}')
    check_originals(records)


if __name__ == '__main__':
    run()
