"""
Pieces of the site's scenes that are placed by hand, cell by cell, in Pocket Academy 3's idiom:
a capsule machine, a magazine rack, a potted plant.

Nothing here is generated, and every colour is one the game paints on a piece of its own. Where
each way of drawing was read off the game, and how the pieces compare with the game's and with
what the site drew before, is in study/own.py; that needs the game's sprite files, this does not.

A piece has to pass these before it is drawn, because no reviewer of the finished picture caught
any of them and a person did (docs/pixel-art-study.md 2.25):

  1  the subject's own shape   What the thing looks like in the world, not the nearest shape the
                               game happens to have. A capsule machine is a dome, a globe and a
                               flared foot, though every machine in the game is a box.
  2  seen from above           The game looks down on everything at a slant. A round rim is an
                               ellipse, its near edge lower than its ends; a foot shows its top.
                               Drawn level from the front, a piece floats over the floor.
  3  against its floor         Colours are chosen on the floor the piece will stand on. Its faces
                               are clearly darker or lighter than that floor and its edge along
                               the floor is dark. Furniture is edged in its own colour darkened;
                               only figures are edged in near-black. No pure white.
  4  a contact shadow          The floor darkened for a row under the lower edge, less at the two
                               ends and in a second row (scene.standing). No black, no blob.
  5  where it would stand      In a scene, things are where they would be in a room: furniture in
                               a row along the back, a plant against the end of a piece or in the
                               gap between two, the open floor in front for the figure. The group
                               sits in the middle of the floor, each thing whole on it.
  6  a good model only         Keep the shape of what the site already draws only if that drawing
                               is good. Where the game has the thing itself, build it as the game
                               does.
"""

from __future__ import annotations

Piece = dict[tuple[int, int], tuple[int, int, int, int]]

COLOURS = {
    '.': None,
    # the vending machine's reds: the lit top, the two faces, the darker reds as outline
    'o': 'b2463c', 'T': 'fe8d92', 'R': 'dd5a56', 'h': 'e8605e', 'c': 'c64033', 'L': 'b83c2d',
    'n': '8f332e', 'k': '7a2c1f', 'D': '54353e',
    'W': 'ffacb3',                                      # the red cabinet sign's lit top edge
    'Z': '4a1919',                                      # the table game's edge along the floor
    # glass: the crane machine's cyans, the museum glass case's dark edge
    'A': 'a9e5e5', 'C': 'd5fafa', 'e': 'c3f3f3', 'G': 'f8f8f8', 'a': '484b67', 'x': '3f3558',
    # capsules: light, middle, dark
    '1': 'ffc8da', '2': 'fc7cb6', '3': 'c34b7f',        # the crane machine's pink
    '4': 'b3dd92', '5': '71d054', '6': '3b8a3b',        # the geography globe's green
    '7': 'ebeb88', '8': 'e6e741', '9': 'cfac2e',        # the yellow cabinet's and the trophy's gold
    'p': '8faed7', 'q': '5073c3', 'r': '4d5a99',        # the blue cabinet
    # the crane machine's knob, and the slit in it
    'K': 'e0e0e0', 'J': 'b6b6b6', 'I': 'a2a2a2', 'S': '606060',
}

CAPSULE_MACHINE = """
. . . . . o o o o . . . . .
. . . . o W W T R n . . . .
. . . o W T T T R c k . . .
. . . n T T T R R c k . . .
. . a G n L c c c k e x . .
. a G C C n n n k C C e x .
a C C 7 8 C C p q C C 1 e x
a C 7 7 8 8 p p q r 1 1 e x
a C 5 8 9 1 2 q r 7 8 2 e x
a A 5 6 1 1 2 2 7 7 8 8 e x
x A 6 p q 2 3 4 5 8 9 1 A x
. x A p q q 4 4 5 5 1 A x .
. x A q q r 5 5 5 6 2 A x .
. . x x q r 2 3 5 6 8 x . .
. . n T x x x x x x h k . .
. . k n T T T T h h c k . .
. . . k n n n n n n k . . .
. . . k J K K J c L k . . .
. . . k J K S J c L k . . .
. . . k I J J I c L k . . .
. . . k h D D R c L k . . .
. n T k h D D R c L k h k .
. n T T k k k k k k h h k .
. k T T T T T T h h h c k .
. k R R R R R R c c L L k .
. . Z k R R R R c c L Z . .
. . . . Z Z Z Z Z Z . . . .
"""

RACK_COLOURS = {
    '.': None,
    # wood: the shop shelf's, light to dark
    'H': 'dfa36f', 'h': 'd2875a', 'w': 'd2875a', 'v': 'b1673f', 'm': '8a4b27', 'n': '8a4b27', 'k': '743d22',
    'o': '743d22',                                      # its outline, along the top
    'O': '432313', 'q': '432313', 'Q': '3a1f11',        # the globe stand's darks: sides and creases, the floor edge
    'P': 'f0efe1',                                      # the shop shelf's cream
    'p': 'd0bca4',                                      # the library table's paper edge
    # covers, the shop shelf's goods: light, middle
    '1': 'ff8cc4', '2': 'e56ea1',                       # pink
    '4': 'aee268', '5': '86d544',                       # green
    '7': 'fce95b', '8': 'f7da4d',                       # yellow
    'a': '51b3d8', 'b': '3da4d3',                       # blue
    'd': 'f58130', 'e': 'f16e1c',                       # orange
}

MAGAZINE_RACK = """
. . . . . . . . . . . o . . . . . . . . . . . . . .
. . . . . . . . . o o H o o . . . . . . . . . . . .
. . . . . . . o o H h h h 2 o o . . . . . . . . . .
. . . . . . o n n h h 1 1 2 p 7 o o . . . . . . . .
. . . . . . O k k h h P P P p 7 7 8 o o . . . . . .
. . . . . . O n h q q H h P p P P 8 p a o o . . . .
. . . . o o H h h h b q q H h P P P p a a b o o . .
. . . o n n h h a a b p d q q H h P p P P b p H o .
. . . O k k h h P P P p d d e q q H h P P h h h h o
. . . O n h q q H h P p P P e p 4 q q n h h h v v O
. o o H h h h 5 q q H h P P P p 4 4 5 q q v v v v O
o n n h h 4 4 5 p 1 q q H h P p P P 5 p h v v v v O
O k k h h P P P p 1 1 2 q q H h P P h h h h v v v O
O n n q q H h P p P P 2 p d q q n h h h v v v v v O
O n n n n q q H h P P P p d d q q v v v v v v v v O
O n n n n n n q q H h P p P P e p h v v v v v v v O
O n n n n n n n n q q H h P P h h h h v v v v v v O
. Q Q n n n n n n n n q q n h h h v v v v v v v v O
. . . Q Q n n n n n n n n q q v v v v v v v v v v O
. . . . . Q Q k k k n n n n w v v v v v v v v m m Q
. . . . . . . Q Q k k k k n w v v v v v m m m Q Q .
. . . . . . . . . Q Q k k k w v v m m m Q Q Q . . .
. . . . . . . . . . . Q Q k w m m Q Q Q . . . . . .
. . . . . . . . . . . . . Q Q Q Q . . . . . . . . .
"""


PLANT_COLOURS = {
    '.': None,
    # the game room plant's leaves, dark to light
    'X': '3c4539', 'd': '49704a', 'm': '519751', 'l': '78c356', 'L': 'aae45c', 'B': 'baec60',
    # its pot: outline, soil, the wall from the shaded left to the lit right, the underside
    'o': '606c72', 'r': 'b8724e', '1': 'b16c48', '2': 'c77f5a', '3': 'd48f66',
    'P': 'bcbab5', 'p': '8c8f90', 'q': 'bfbdb9', 'w': 'd3cdc8', 'e': 'e6ddd6', 'E': 'ede5dd', 'u': '515a60', 'v': '999896',
}

POTTED_PLANT = """
. . . . . . m . . . . . .
. . . . . m L d . m . . .
. . . m . d l d m L d . .
. . m L d d m X d l d . .
. m l d X m L d X d m m .
. d d X m L l d m L l d .
m L m d d m d X d l d X .
d l l d m B l d m d X d .
. d X d d l m d L l d . .
. . d m X d X d m d . . .
. . . o r X m X r o . . .
. . . o P 1 2 3 E o . . .
. . . o p q w e E o . . .
. . . o p q w e E o . . .
. . . o p q w e E o . . .
. . . . u v v v u . . . .
"""


def drawn(rows: str, colours: dict[str, str | None]) -> Piece:
    out = {}
    for y, row in enumerate(rows.strip().splitlines()):
        for x, cell in enumerate(row.split()):
            if colours[cell]:
                out[x, y] = (*bytes.fromhex(colours[cell]), 255)
    return out


def capsule_machine() -> Piece:
    return drawn(CAPSULE_MACHINE, COLOURS)


def magazine_rack() -> Piece:
    return drawn(MAGAZINE_RACK, RACK_COLOURS)


def potted_plant() -> Piece:
    return drawn(POTTED_PLANT, PLANT_COLOURS)
