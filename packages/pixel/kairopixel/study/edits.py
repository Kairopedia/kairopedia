"""
How Pocket Academy 3 makes one piece out of another, and new pieces made the same way.

The game does not draw every piece afresh. Its three prep room chairs are one drawing in
different colours; its school chair and its music room chair are one frame in two materials;
its hedge is drawn four times from one picture (study/hedge.py). This module checks such pairs
pixel by pixel: where the two have the same outline, it reads off which colour of the one
becomes which colour of the other, and counts the pixels that follow that.

It then makes pieces the game does not have with those edits alone. Every shape is one of the
game's own, and every colour comes from a ramp the game uses on another piece; only the pairing
is new. These are for the blind test below and are written to the cache, not to the repository:
they are the game's drawings recoloured.

  blind test  The new pieces and some of the game's own, shuffled and numbered on one sheet,
              with the key in a file beside it. A reviewer who is not told which are which has
              to pick out the imitations; a second sheet of the game's pieces alone shows how
              many it calls imitations anyway.

Usage:
    python3 -m kairopixel.study.edits            the pairs
    python3 -m kairopixel.study.edits --blind    write the two sheets and the key
"""

from __future__ import annotations
import argparse
import json
import random
from collections import Counter, defaultdict

from PIL import Image, ImageDraw

from . import kairo_assets as ka
from .native_grid import CACHE

Point = tuple[int, int]
RGB = tuple[int, int, int]

# The pairs: what the edit is, the piece it starts from and the piece it makes.
PAIRS = (
    ('another colour', ('math_pre', 1), ('science_pre', 1)),
    ('another room, same colour', ('math_pre', 1), ('socialstudies_pre', 1)),
    ('a line round it', ('socialstudies_pre', 1), ('student_council', 1)),
    ('another material, mirrored', ('desk1', 1), ('music_pre', 1, True)),
)
# Pieces with things on them: the bare piece, the piece with things, and how far the bare one lies in it.
LADEN = (
    ('a keyboard on the desk', ('desk1', 0), ('music', 1), (0, 0)),
    ('a globe and a sheet on the desk', ('desk1', 0), ('geography', 1), (0, 9)),
)
# Pieces that look joined from equal parts, and two that are not: do they repeat along a 2:1 direction?
JOINED = (('staff desks', ('staffroom', 4)), ('club table', ('room_club', 1)), ('theatre seats', ('theater', 1)),
          ('school desk, for comparison', ('desk1', 0)), ('guidance table, for comparison', ('guidance', 2)))

# Fabric ramps the game uses, lightest first, and where each was read.
BLUE = ((110, 131, 250), (67, 89, 214), (60, 45, 196))      # the math prep room's chair
GREEN = ((64, 196, 55), (35, 163, 27), (16, 145, 31))       # the science prep room's chair
ORANGE = ((255, 121, 51), (241, 106, 45), (200, 78, 42))    # the cafeteria's chair
RED = ((255, 132, 94), (253, 83, 86), (215, 61, 78))        # the theatre's seats


def sprite(room: str, n: int, mirrored: bool = False) -> dict[Point, tuple[int, int, int, int]]:
    names = ka.read_list('chip', 'img.inf')
    key = [k for k in ka.read_clip('chip', room).frame(0) if k.image >= 0][n]
    x, y, w, h = key.source
    im = ka.read_sheet('chip', names[key.image][0]).crop((x, y, x + w, y + h))
    im = im.crop(im.getbbox())
    if mirrored:
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    return {(i, j): im.getpixel((i, j)) for i in range(im.width) for j in range(im.height) if im.getpixel((i, j))[3]}


def swap(piece: dict, colours: dict[RGB, RGB]) -> dict:
    """The piece with some of its colours exchanged for others."""
    return {p: (*colours.get(c[:3], c[:3]), c[3]) for p, c in piece.items()}


def mirror(piece: dict) -> dict:
    last = max(x for x, _ in piece)
    return {(last - x, y): c for (x, y), c in piece.items()}


def things(bare: dict, laden: dict, at: Point) -> dict:
    """What lies on the laden piece: its pixels that are not the bare piece's, from the bare piece's corner."""
    dx, dy = at
    return {(x - dx, y - dy): c for (x, y), c in laden.items() if bare.get((x - dx, y - dy)) != c}


def put(piece: dict, layer: dict) -> dict:
    """The piece with a layer of things painted over it, both moved so that nothing has a negative row."""
    up = -min(0, min(y for _, y in layer))
    out = {(x, y + up): c for (x, y), c in piece.items()}
    out.update({(x, y + up): c for (x, y), c in layer.items()})
    return out


def taller(piece: dict, row: int, tip: dict | None = None) -> dict:
    """The piece a row taller: its row `row` drawn twice, as the game makes its gate hedge from its fence hedge."""
    out = {(x, y + (y > row)): c for (x, y), c in piece.items()}
    out.update({(x, row + 1): c for (x, y), c in piece.items() if y == row})
    if tip:
        out = {(x, y + 1): c for (x, y), c in out.items()} | tip
    return out


def hedge(name: str) -> dict:
    from .hedge import original
    return original(name)


def pairs() -> None:
    print(f'{"edit":28s}{"pixels":>7s}{"shape":>7s}{"colours":>9s}{"one to one":>12s}{"pixels that follow":>20s}')
    for label, a, b in PAIRS:
        one, other = sprite(*a), sprite(*b)
        both = set(one) & set(other)
        becomes = defaultdict(Counter)
        for p in both:
            becomes[one[p]][other[p]] += 1
        follow = sum(max(t.values()) for t in becomes.values())
        print(f'{label:28s}{len(one):7d}{len(set(one) ^ set(other)):7d}{len(becomes):9d}'
              f'{sum(len(t) == 1 for t in becomes.values()):12d}{follow:13d} of {len(both)}')
    print()
    for label, a, b, (dx, dy) in LADEN:
        bare, laden = sprite(*a), sprite(*b)
        same = sum(laden.get((x + dx, y + dy)) == c for (x, y), c in bare.items())
        print(f'{label}: {same} of the bare piece\'s {len(bare)} pixels are unchanged; the things are {len(things(bare, laden, (dx, dy)))} pixels')
    print()
    for label, a in JOINED:
        m = sprite(*a)
        best = (0.0, 0, 0)
        for k in range(3, 24):
            for dx in (2 * k, -2 * k):
                pairs_ = [(q, (q[0] + dx, q[1] + k)) for q in m if (q[0] + dx, q[1] + k) in m]
                if len(pairs_) >= len(m) // 4:
                    best = max(best, (sum(m[q] == m[r] for q, r in pairs_) / len(pairs_), dx, k))
        print(f'{label}: moved ({best[1]:+d}, {best[2]:+d}) along 2:1 it agrees with itself on {100 * best[0]:.0f}% of the pixels that overlap')
    print()
    low, high = hedge('fence, right'), hedge('gate')
    tip = {p: c for p, c in high.items() if p[1] == 0}
    for row in (5, 6):
        made = taller(low, row, tip)
        both = set(made) & set(high)
        print(f'the fence hedge with its row {row} drawn twice and the gate hedge\'s tip, against the gate hedge: '
              f'shape {len(set(made) ^ set(high))}, identical {sum(made[q] == high[q] for q in both)} of {len(both)}')


def ours() -> dict[str, dict]:
    """The new pieces: shapes and colours of the game's, changed only by edits checked above."""
    prep, social = sprite('math_pre', 1), sprite('socialstudies_pre', 1)
    school, music = sprite('desk1', 1), mirror(sprite('music_pre', 1))
    desk = sprite('desk1', 0)
    low = hedge('fence, right')
    # The same chair in the social studies room differs from the math room's only in the pixels by the floor.
    room = {a[:3]: b[:3] for a, b in ((prep[q], social[q]) for q in prep) if a != b}
    # What the school chair's wood and its metal become on the music room's chair.
    becomes = defaultdict(Counter)
    for q in set(school) & set(music):
        becomes[school[q][:3]][music[q][:3]] += 1
    material = {a: t.most_common(1)[0][0] for a, t in becomes.items()}
    wood = {a: b for a, b in material.items() if a[0] != a[1]}            # the school chair's browns
    metal = {a: b for a, b in material.items() if a[0] == a[1] and a[0] > 100}  # its light greys
    call_orange = {(107, 177, 245): (255, 121, 51), (84, 147, 222): (241, 106, 45), (51, 97, 178): (206, 81, 41),
                   (88, 108, 152): (182, 68, 40), (41, 72, 120): (122, 64, 35), (39, 72, 107): (107, 55, 32)}
    keyboard = things(desk, sprite('music', 1), (0, 0))
    globe = things(desk, sprite('geography', 1), (0, 9))
    return {
        'prep chair, theatre red, in the social studies room': swap(prep, dict(zip(BLUE, RED)) | room),
        'prep chair, science green, in the social studies room': swap(prep, dict(zip(BLUE, GREEN)) | room),
        'school chair in the music chair\'s wood': swap(school, wood),
        'school chair in the music chair\'s metal': swap(school, metal),
        'CALL chair in the cafeteria oranges, mirrored': mirror(swap(sprite('CALL', 2), call_orange)),
        'school desk with the globe and the keyboard': put(desk, globe | {q: c for q, c in keyboard.items() if q not in globe}),
        'fence hedge, a row taller': taller(low, 5),
        'fence hedge, mirrored': mirror(low),
    }


def theirs() -> dict[str, dict]:
    return {
        'math prep chair': sprite('math_pre', 1), 'science prep chair': sprite('science_pre', 1),
        'school chair': sprite('desk1', 1), 'music prep chair': sprite('music_pre', 1),
        'CALL chair': sprite('CALL', 2), 'school desk': sprite('desk1', 0), 'geography desk': sprite('geography', 1),
        'music desk': sprite('music', 1), 'fence hedge': hedge('fence, left'), 'gate hedge': hedge('gate'),
    }


def more_of_theirs() -> dict[str, dict]:
    return {
        'social studies prep chair': sprite('socialstudies_pre', 1), 'student council chair': sprite('student_council', 1),
        'cafeteria chair': sprite('cafeteria', 1), 'computer chair': sprite('computer', 2),
        'science room chair': sprite('science', 2), 'fence hedge, right': hedge('fence, right'),
        'cafeteria chair, from behind': sprite('cafeteria', 3), 'guidance chair': sprite('guidance', 1),
    }


def sheet(pieces: list[tuple[str, dict]], path, columns: int = 6, scale: int = 8) -> None:
    paper = (196, 160, 116, 255)
    cw = max(max(x for x, _ in m) + 1 for _, m in pieces) + 6
    ch = max(max(y for _, y in m) + 1 for _, m in pieces) + 8
    rows = (len(pieces) + columns - 1) // columns
    out = Image.new('RGBA', (columns * cw * scale, rows * ch * scale), paper)
    pen = ImageDraw.Draw(out)
    for n, (_, m) in enumerate(pieces):
        w, h = max(x for x, _ in m) + 1, max(y for _, y in m) + 1
        small = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        for p, c in m.items():
            small.putpixel(p, c)
        ox, oy = (n % columns) * cw * scale, (n // columns) * ch * scale
        out.alpha_composite(small.resize((w * scale, h * scale), Image.NEAREST), (ox + (cw - w) * scale // 2, oy + (ch - h - 1) * scale))
        pen.text((ox + 6, oy + 4), str(n + 1), fill=(40, 30, 20, 255))
    out.convert('RGB').save(path)


def blind(seed: int) -> None:
    made, real = ours(), theirs()
    mixed = [(name, m, 'imitation') for name, m in made.items()] + [(name, m, 'the game\'s') for name, m in real.items()]
    random.Random(seed).shuffle(mixed)
    control = list(real.items()) + list(more_of_theirs().items())
    random.Random(seed + 1).shuffle(control)
    folder = CACHE / '_assets'
    sheet([(name, m) for name, m, _ in mixed], folder / 'blind-mixed.png')
    sheet(control, folder / 'blind-control.png')
    key = {'mixed': {n + 1: [kind, name] for n, (name, _, kind) in enumerate(mixed)},
           'control': {n + 1: name for n, (name, _) in enumerate(control)}}
    (folder / 'blind-key.json').write_text(json.dumps(key, indent=1))
    print(f'{folder}/blind-mixed.png, blind-control.png and blind-key.json')
    print('imitations in the mixed sheet: ' + ', '.join(str(n + 1) for n, (_, _, kind) in enumerate(mixed) if kind == 'imitation'))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--blind', action='store_true')
    parser.add_argument('--seed', type=int, default=7)
    args = parser.parse_args()
    if not ka.ASSETS.exists():
        raise SystemExit(f'no sprite files at {ka.ASSETS}; see kairo_assets.py')
    if args.blind:
        blind(args.seed)
    else:
        pairs()


if __name__ == '__main__':
    main()
