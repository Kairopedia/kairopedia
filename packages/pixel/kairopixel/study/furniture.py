"""
One-to-one check of the furniture layouts against Pocket Academy 3's own pieces.

A room clip (chip/*.seb) draws a base, floor and walls, and then the pieces that furnish it,
each cut from the same image (kairo_assets.py). Each case in CASES names the game's piece and
the furniture.Table or chair that describes how it is built, read off the piece.
This module lays that out, paints the layout with the colour the game uses most for each role,
and compares the two pixel by pixel. So the only thing taken from the original is a colour per
role, beside the settings; every pixel that differs is one the layout places differently. Like
replica.py for figures:

  shape   pixels one has and the other has not
  colour  pixels both have, of a different colour
  off     those of `colour` that differ by more than FAR in some channel: the game lays faint
          gradients over large faces, which no colour per role can follow
  grain   those of `colour` that lie on the top: the layout paints the top in one colour, and
          the game draws wood grain, seams and the shadows of things on it
  on top  pixels where the original has something lying on the table (a book, a tray); the
          layout draws the bare table, so these are left out of the other counts

--search checks the reading of the tables: from each case's table it tries other settings and
reports any that differ from the original less. It is a check, not the source of the settings: left to
itself it can settle on a layout that fits by accident (it once took a low table's shadow for
rows of its slab).

The sprite files are not in the repository; see kairo_assets.py.

Usage:
    python3 -m kairopixel.study.furniture                   the table
    python3 -m kairopixel.study.furniture --only NAME       one case
    python3 -m kairopixel.study.furniture --search          look for settings that fit better
"""

from __future__ import annotations
import argparse
import itertools
from collections import Counter, defaultdict
from dataclasses import MISSING, dataclass, fields, replace

from PIL import Image

from ..furniture import Books, Box, Chair, FacingChair, Flat, SlatChair, SwivelChair, Table
from . import kairo_assets as ka
from .native_grid import CACHE

Point = tuple[int, int]
RGBA = tuple[int, int, int, int]
FAR = 12  # a colour within this of the original's, in every channel, is the same tone


@dataclass(frozen=True)
class Case:
    room: str          # the room clip
    piece: int         # the piece's index among the clip's keyframes (0 is the room's base)
    note: str
    table: Table | Chair | FacingChair | SwivelChair | Box  # SlatChair is a Chair
    rise: int = 0      # rows the table stands below the piece's first: things on it can reach higher
    # Pixels of the piece that are something lying on the table: (x0, y0, x1, y1) boxes.
    things: tuple[tuple[int, int, int, int], ...] = ()
    flipped: bool = False  # the piece faces the other way: compare its mirror image
    # What lies on the piece and is laid out too: (its layout, column, row) in the piece.
    also: tuple[tuple[Flat | Books, int, int], ...] = ()


CASES = {
    'guidance': Case('guidance', 2, 'wooden table, guidance room', Table(5, 7)),
    'cafeteria': Case(
        'cafeteria', 2, 'two white tables with a tray, cafeteria',
        Table(8, 8, slab=1, deep=True, blunt=True, cut=True, joined=True, legs=7, stagger=(0, 0, 1), foot='point',
              drop=6, spill='r', tucked=True),
        things=((10, 2, 23, 12),)),
    'student-council': Case(
        'student_council', 3, 'two wooden tables with a laptop and books, student council',
        Table(10, 8, joined=True, legs=7, through=1, drop=5, spill='lr', tucked=True), rise=3,
        things=((13, 9, 24, 20),), also=((Flat(), 6, 11), (Flat(), 26, 10), (Books(), 19, 0))),
    'principal': Case(
        'principal', 1, "low wooden table with a doily, principal's office",
        Table(4, 6, slab=1, deep=True, blunt=True, inset=1, legs=5, stagger=(0, -1, 0), foot='post', through=1, drop=4,
              tucked=True),
        things=((4, 2, 18, 8),)),
    'desk': Case(
        'desk1', 0, 'school desk on a metal frame, classroom',
        Table(8, 4, slab=4, cut=True, wide='l', legs=9, stagger=(0, -1, 0), through=3, rail=True, drop=9, tucked=True)),
    'school-chair': Case('desk1', 1, 'school chair on a metal frame, from behind, classroom', Chair()),
    'wooden-chair': Case('science', 2, 'wooden chair, from behind, science room',
                         Chair(outlined=False, feet=(13, 16, 14), spill=False, reach=1)),
    'music-chair': Case('music_pre', 1, 'chair with a wooden back on a metal frame, from behind and mirrored, music room',
                        Chair(), flipped=True),
    'cafeteria-chair': Case('cafeteria', 1, 'cushioned chair, from the front, cafeteria', FacingChair()),
    'cafeteria-chair-back': Case('cafeteria', 3, 'the same chair from behind, cafeteria', SlatChair()),
    'call-chair': Case('CALL', 2, 'swivel chair with a cushion, from behind, CALL room', SwivelChair()),
    'computer-chair': Case('computer', 2, 'swivel chair with a bucket shell, from behind, computer room',
                           SwivelChair(bucket=True, stem=2, apart=3, broad=False)),
    'sewing-counter': Case('homeEc', 1, 'counter with a cutting mat and a sewing machine, home economics',
                           Table(9, 4, slab=9, deep=True, wide='r', foot='none'), rise=3, things=((13, 0, 23, 9),)),
    'pedestal': Case('museum', 1, 'wooden pedestal under an exhibit, museum', Box(), rise=3,
                     things=((2, 0, 10, 6), (3, 6, 9, 7))),
    'pedestal-statue': Case('museum', 2, 'the same pedestal under a statue, museum', Box(), rise=9,
                            things=((0, 0, 12, 12), (3, 12, 9, 14))),
}


def piece(case: Case) -> dict[Point, RGBA]:
    """The game's piece, trimmed to its drawn pixels: (x, y) -> RGBA."""
    names = ka.read_list('chip', 'img.inf')
    key = [k for k in ka.read_clip('chip', case.room).frame(0) if k.image >= 0][case.piece]
    x, y, w, h = key.source
    im = ka.read_sheet('chip', names[key.image][0]).crop((x, y, x + w, y + h))
    if key.mirrored != case.flipped:
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    im = im.crop(im.getbbox())
    return {(i, j): im.getpixel((i, j)) for i in range(im.width) for j in range(im.height) if im.getpixel((i, j))[3]}


def things(case: Case, original: dict[Point, RGBA]) -> set[Point]:
    return {(x, y) for x0, y0, x1, y1 in case.things for x in range(x0, x1) for y in range(y0, y1)} & set(original)


def placed(table, rise: int) -> dict[Point, str]:
    """The table's layout, `rise` rows down."""
    return {(x, y + rise): role for (x, y), role in table.layout().items()}


def laid(case: Case) -> dict[Point, str]:
    """The case's whole layout: its piece, and over it what lies on it."""
    layout = placed(case.table, case.rise)
    for thing, x0, y0 in case.also:
        layout.update({(x + x0, y + y0): role for (x, y), role in thing.layout().items()})
    return layout


def fit_colours(layout: dict[Point, str], original: dict[Point, RGBA], skip: set[Point]) -> dict[str, RGBA]:
    """
    The colour the original uses most under each role (pixels in `skip` left out). A role under
    which the original mostly draws nothing gets no colour, and is not drawn.
    """
    seen = defaultdict(Counter)
    for p, role in layout.items():
        if p not in skip:
            seen[role][original.get(p)] += 1
    most = {role: counts.most_common(1)[0][0] for role, counts in seen.items()}
    return {role: colour for role, colour in most.items() if colour is not None}


def compare(layout: dict[Point, str], colours: dict[str, RGBA], original: dict[Point, RGBA], skip: set[Point]):
    ours = {p: colours[r] for p, r in layout.items() if r in colours}
    shape = sum(1 for p in set(ours) ^ set(original) if p not in skip)
    differ = [p for p in set(ours) & set(original) if ours[p] != original[p] and p not in skip]
    grain = sum(1 for p in differ if layout[p] == 'top')
    on_top = sum(1 for p in skip if ours.get(p) != original.get(p))
    return ours, shape, len(differ), grain, on_top


def far(ours: dict[Point, RGBA], original: dict[Point, RGBA], skip: set[Point]) -> int:
    """The pixels both have whose colours are more than FAR apart in some channel."""
    return sum(1 for p in set(ours) & set(original)
               if p not in skip and max(abs(a - b) for a, b in zip(ours[p], original[p])) > FAR)


def differing(table: Table, rise: int, original: dict[Point, RGBA], skip: set[Point]) -> int:
    layout = placed(table, rise)
    _, shape, colour, _, _ = compare(layout, fit_colours(layout, original, skip), original, skip)
    return shape + colour


def told(table) -> str:
    """The piece's settings that are not the plain ones."""
    kept = [f.name for f in fields(table) if f.default is MISSING or getattr(table, f.name) != f.default]
    return f'{type(table).__name__.lower()} ' + ', '.join(f'{k}={getattr(table, k)!r}' for k in kept)


def search(case: Case, original: dict[Point, RGBA], skip: set[Point]) -> tuple[Table, int]:
    """
    Settings that differ from the original less than the case's own, if the search finds any.

    The piece's width gives a + b, and an odd width a table with its right column cut. The rest
    is tried a group of settings at a time, each group with the others as they stand, until
    nothing changes: the diamond and where it stands, the slab, the legs, how each leg differs,
    the shadow. A setting has to differ less to replace the one that stands.
    """
    w = max(x for x, _ in original) + 1
    half = (w + w % 2 - 2) // 2

    def diamond(t: Table, rise: int):
        return ((replace(t, a=a, b=half - a, wide=w), r)
                for a, r, w in itertools.product(range(2, half - 1), range(6), ('', 'l', 'r', 'lr')))

    def slab(t: Table, rise: int):
        return ((replace(t, slab=s, deep=d, blunt=b), rise)
                for s, d, b in itertools.product(range(12), (False, True), (False, True)))

    def legs(t: Table, rise: int):
        return ((replace(t, inset=i, legs=n, foot=f, joined=j), rise)
                for i, n, f, j in itertools.product((1, 2), range(3, 12), ('flat', 'point', 'post', 'none'), (False, True)))

    def each_leg(t: Table, rise: int):
        return ((replace(t, stagger=s, through=n, rail=r), rise)
                for s, n, r in itertools.product(itertools.product((-1, 0, 1), repeat=3), range(4), (False, True)))

    def shadow(t: Table, rise: int):
        return ((replace(t, drop=d, spill=s, tucked=k), rise)
                for d, s, k in itertools.product(range(3, 12), ('', 'l', 'r', 'lr'), (False, True)))

    best = (case.table, case.rise)
    least = differing(*best, original, skip)
    for _ in range(4):
        before = best
        for group in (diamond, slab, legs, each_leg, shadow):
            for found in group(*best):
                if (n := differing(*found, original, skip)) < least:
                    best, least = found, n
        if best == before:
            break
    return best


def run(cases: dict[str, Case], look: bool = False) -> dict[str, tuple]:
    print(f'{"piece":21s}{"pixels":>7s}{"shape":>7s}{"colour":>7s}{"off":>7s}{"grain":>7s}{"on top":>7s}  layout')
    out = {}
    for name, case in cases.items():
        original = piece(case)
        skip = things(case, original)
        layout = laid(case)
        ours, shape, colour, grain, on_top = compare(layout, fit_colours(layout, original, skip), original, skip)
        off = far(ours, original, skip)
        print(f'{name:21s}{len(original):7d}{shape:7d}{colour:7d}{off:7d}{grain:7d}{on_top:7d}  {case.rise} down, {told(case.table)}')
        if look and isinstance(case.table, Table):
            table, rise = search(case, original, skip)
            if (table, rise) != (case.table, case.rise):
                print(f'{"":21s}fits better by {shape + colour - differing(table, rise, original, skip)}:  {rise} down, {told(table)}')
        out[name] = (original, ours, skip)
    return out


def sheet(original, ours, skip, path, scale=16) -> None:
    pts = set(original) | set(ours)
    w, h = max(x for x, _ in pts) + 1, max(y for _, y in pts) + 1
    panels = [Image.new('RGB', (w, h), (196, 160, 116)) for _ in range(3)]
    for p, c in original.items():
        panels[0].putpixel(p, c[:3])
    for p, c in ours.items():
        panels[1].putpixel(p, c[:3])
    for p in pts:
        a, b = original.get(p), ours.get(p)
        panels[2].putpixel(p, (235, 235, 235) if p in skip else (150, 200, 150) if a == b
                           else (255, 0, 255) if (a is None) != (b is None) else (220, 40, 40))
    out = Image.new('RGB', (3 * w * scale + 2 * scale, h * scale), (255, 255, 255))
    for k, im in enumerate(panels):
        out.paste(im.resize((w * scale, h * scale), Image.NEAREST), (k * (w * scale + scale), 0))
    out.save(path)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--only', choices=list(CASES))
    parser.add_argument('--search', action='store_true')
    args = parser.parse_args()
    if not ka.ASSETS.exists():
        raise SystemExit(f'no sprite files at {ka.ASSETS}; see kairo_assets.py')
    results = run({args.only: CASES[args.only]} if args.only else CASES, args.search)
    for name, (original, ours, skip) in results.items():
        sheet(original, ours, skip, CACHE / '_assets' / f'furniture-{name}.png')
    print(f'sheets: {CACHE / "_assets"}/furniture-*.png')


if __name__ == '__main__':
    main()
