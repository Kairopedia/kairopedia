"""
The hedge that Pocket Academy 3 plants by its school gate and along its fence, rebuilt one to
one (docs/pixel-art-study.md, 2.18; study/hedge.py measures it).

The game draws this hedge four times from one hand-drawn picture: twice at the fence, and by
the gate a version a row higher at its top and in its body. The copies have the same outline
but not the same colours: of the 138 pixels of the two at the fence 85 are identical, and 117
are as bright as each other to within a tenth. A rebuild can be asked no more than that.

The outline is the artist's, copied row by row, and so it is kept with the game art and not
here (reference.py); without the art a Hedge has no layout. Everything inside the outline
follows from rules, by where a pixel lies in it:

  - The hedge is a long mound lying along the 2:1 direction, in a planter whose rim cuts its
    lower edge off in a V.
  - There is no line round it, but its outermost pixel is a step darker all the way round, and
    at the right end of a row so is the pixel next to it. The top row is lighter between its
    two ends.
  - The lightest tone is a crest two rows in from the upper outline, one pixel thick over the
    top and two where the mound's right shoulder falls away; the rows above and below it are
    a step darker.
  - Under the crest the mound has two faces that meet in an edge: the one towards the lower
    right is the lit one, the one towards the lower left is darker, like the faces of a box.
  - It is darkest along the planter's rim.
"""

from __future__ import annotations
from dataclasses import dataclass

from . import reference

Point = tuple[int, int]


@dataclass(frozen=True)
class Hedge:
    """The hedge in one of the two sizes the game draws: at the fence, or `tall`, by the gate."""
    tall: bool = False
    edge: int = 9  # the column where its two faces meet

    def layout(self) -> dict[Point, str]:
        rows = reference.require('HEDGE_GATE' if self.tall else 'HEDGE_FENCE')
        inside = {(x, y) for y, (first, last) in enumerate(rows) for x in range(first, last + 1)}
        top = {x: min(y for xx, y in inside if xx == x) for x, _ in inside}
        bottom = {x: max(y for xx, y in inside if xx == x) for x, _ in inside}
        roles: dict[Point, str] = {}
        for x, y in inside:
            first, last = rows[y]
            below, above = y - top[x], bottom[x] - y   # rows from the upper outline and from the lower one
            side = 'r' if x >= self.edge else 'l'
            shoulder = self.edge < x <= self.edge + 3   # where the upper outline falls away to the right
            if above == 0 and below >= 3:
                roles[x, y] = 'hedge_rim'
            elif x in (first, last):
                roles[x, y] = 'hedge_edge'
            elif below == 0:
                roles[x, y] = 'hedge_brow'
            elif last - x == 1:
                roles[x, y] = 'hedge_end'
            elif below == 2 or (below == 3 and shoulder):
                roles[x, y] = 'hedge_crest'
            elif below == 1:
                roles[x, y] = 'hedge_shoulder'
            elif above == 1:
                roles[x, y] = 'hedge_low_' + side
            else:
                roles[x, y] = f'hedge_{side}{min(below, 5)}'
        return roles
