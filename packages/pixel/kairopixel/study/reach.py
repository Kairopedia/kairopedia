"""
How far the original heads (parts.HEADS) reach, measured against Pocket Academy 3's own heads.

A hairstyle can be told apart from the others and still be out of scale for the game. Two numbers
say whether it is, both counted in cells with the heads laid mouth on mouth:

  size    the cells of the head. The game's heads have 121 to 189.
  astray  the cells that lie where at most one of the game's heads has anything. The game's two
          most unusual heads (face_woman21's twin tails, face_woman30's bow) have 18 and 16 that
          only one other head shares; no other has more than 7.

An original head is kept within both: no larger than the game's largest and no further astray
than its most unusual (docs/pixel-art-study.md, 2.30).

Usage:
    python3 -m kairopixel.study.reach
"""
from __future__ import annotations
import os
from collections import Counter

from ..parts import HEADS
from . import kairo_assets as ka

SIZE, ORIGIN = (40, 44), (20, 38)
MOUTH = (19, 23)                 # the mouth's pixel nearer the back of the head, standing, on that canvas
MASKS = ('face_man07', 'face_man30', 'face_woman27')    # whole-head masks, not hair


def game_heads() -> dict[str, set[tuple[int, int]]]:
    """The cells of each of the game's heads relative to the mouth, mirrored to face right as parts are written."""
    clip = ka.read_clip('body', 'stand_d')
    names = sorted({f.split('.')[0] for f in os.listdir(ka.ASSETS / 'body')})
    heads = {}
    for name in names:
        if not name.startswith(('face_man', 'face_woman')) or name in MASKS:
            continue
        image = ka.Figures('body', None, name).draw(clip, 0, SIZE, ORIGIN)
        pixels = image.load()
        heads[name] = {(MOUTH[0] - x, y - MOUTH[1]) for y in range(SIZE[1]) for x in range(SIZE[0]) if pixels[x, y][3]}
    return heads


def cells(name: str) -> set[tuple[int, int]]:
    part = HEADS[name]
    mouth = next(y for y, row in enumerate(part.rows) if 'M' in row)
    return {(x - part.axis, y - mouth) for y, row in enumerate(part.rows) for x, ch in enumerate(row) if ch != '.'}


def main() -> None:
    game = game_heads()
    filled = Counter(cell for head in game.values() for cell in head)
    sizes = sorted(map(len, game.values()))
    own = sorted(((sum(filled[c] <= 2 for c in head), name) for name, head in game.items()), reverse=True)
    print(f'{len(game)} heads of the game: {sizes[0]} to {sizes[-1]} cells, median {sizes[len(sizes) // 2]}')
    print('cells only one other head shares, the most:', ', '.join(f'{n} {k}' for k, n in own[:5]))
    names = [n for n in HEADS if 'p' in HEADS[n].colors]
    rows = sorted(((sum(filled.get(c, 0) <= 1 for c in cells(n)), len(cells(n)), n) for n in names), reverse=True)
    print(f'{len(names)} original heads, cells astray and size:')
    for astray, size, name in rows:
        flag = '  over' if astray > own[0][0] or size > sizes[-1] else ''
        print(f'  {name:14s} {astray:3d} {size:4d}{flag}')


if __name__ == '__main__':
    main()
