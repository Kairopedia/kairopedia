"""
Furniture measured on 1x native grids (see native_grid.py) and scored by benchmark.py.

The measured pieces come from the start-up office of Game Dev Story (screenshot 4), the
only cached screenshot where a desk and a chair stand free of people and other furniture:

  work_table    a white table, drawn from its construction so that its size can change
  office_chair  a swivel chair, 14x23 px, transcribed cell by cell like the reference parts
                of reference.py and kept with them outside this repository; it is there to
                be scored, not to be shown on the site

The pieces for the site's own scenes are not drawn as flat pictures. They are put together
in space with Assembly, from boxes that follow the table's line rules, so that a piece looks
right from the side it is seen from and things stand where they would in a room:

  monitor       a boxy monitor whose screen faces the lower right
  keyboard      a flat block with keys
  swivel_chair  for a sitter facing any of the four ways: from behind it is laid out as
                Pocket Academy 3 lays out its own (furniture.SwivelChair), from the front it
                is a seat, a back rest, a post and a star base

What the table shows about how Kairosoft builds furniture:
  - The outline follows the material: navy on white furniture, not the brown-black of the
    characters.
  - Only the silhouette gets the outline colour. The edges inside it, where the top meets
    the two front faces, are one row of a mid tone.
  - A slab is four rows thick on screen: that edge row, two rows of face, the outline.
  - The face towards the lower left is as light as the top; the one towards the lower right
    is a step darker. The lit face keeps the front corner's column.
  - A leg is four pixels wide (outline, light, mid, outline) and ends in a two-pixel cap.
  - The shadow is the footprint, darkened evenly, with a hard edge.
"""

from __future__ import annotations

from . import reference
from .engine import PixelCanvas
from .furniture import SwivelChair, colours, draw

TABLE_COLORS = {
    'outline': '#212d3a',
    'top': '#f1f2f4',
    'edge': '#9ca9b7',        # the inner edge between the top and a front face
    'face_left': '#f0f5f9',   # lit front face
    'face_right': '#bcc5cf',  # shaded front face
    'leg_light': '#b9c1cb',
    'leg_mid': '#868f9b',
}
SLAB = 3  # rows from the inner edge row to the slab's lower outline
# Furniture darkens the floor under it to about 0.52 of its colour, with a hard edge
# (measured on the rug and on the wood floor under this table).
FLOOR_SHADOW = (0, 0, 0, 122)


def footprint(a: int, b: int) -> list[tuple[int, int]]:
    """The pixels of an `a` x `b` top plane (see _block), relative to its bounding box."""
    cells = []
    for x in range(2 * a + 2 * b + 2):
        top = a - x // 2 if x <= 2 * a + 1 else (x - 2 * a) // 2
        bottom = a + x // 2 if x < 2 * b else a + 2 * b - x // 2
        cells += [(x, y) for y in range(top, bottom + 1)]
    return cells


def _block(canvas: PixelCanvas, ox: int, oy: int, a: int, b: int, h: int, col: dict[str, str]) -> None:
    """
    A box in 2:1 isometric view, with the measured line rules: outline on the silhouette, one
    row of `edge` where the top meets a front face, the lit face on the lower left. The top's
    back corner is at row `oy`; its left edge runs `a` rows down to the left and its right
    edge `b` rows down to the right from there. `h` is the rows from the edge row to the
    lower outline.
    """
    xr = 2 * a + 2 * b + 1  # the right corner's column
    for x in range(xr + 1):
        top = a - x // 2 if x <= 2 * a + 1 else (x - 2 * a) // 2   # the top's outline row
        edge = a + x // 2 if x < 2 * b else a + 2 * b - x // 2     # the inner edge row
        if x in (0, xr):
            # The two side corners are a vertical run of outline.
            for y in range(top, top + h + 1):
                canvas.px(ox + x, oy + y, col['outline'])
            continue
        canvas.px(ox + x, oy + top, col['outline'])
        for y in range(top + 1, edge):
            canvas.px(ox + x, oy + y, col['top'])
        if edge > top:
            canvas.px(ox + x, oy + edge, col['edge'])
        for y in range(edge + 1, edge + h):
            canvas.px(ox + x, oy + y, col['face_left'] if x <= 2 * b else col['face_right'])
        canvas.px(ox + x, oy + edge + h, col['outline'])


def work_table(
    a: int = 17,
    b: int = 7,
    legs: tuple[int, int, int] = (11, 10, 10),
    colors: dict[str, str] | None = None,
) -> PixelCanvas:
    """
    A table in 2:1 isometric view. The top's back corner is at the top of the sprite; its
    left edge runs `a` rows down to the left and its right edge `b` rows down to the right,
    two pixels per row. `legs` are the rows of leg below the slab at the left, front and
    right corners (the back leg is hidden). The defaults are the measured table: 50x39 px,
    whose left leg is a row longer than the other two.
    """
    col = TABLE_COLORS | (colors or {})
    xr = 2 * a + 2 * b + 1  # the right corner's column
    canvas = PixelCanvas(xr + 1, a + b + SLAB + 2 + max(legs) + 1)

    # Legs first, so that the slab covers where they meet it:
    # (first column, first row below the slab, rows, shades from left to right).
    light, mid = col['leg_light'], col['leg_mid']
    for x0, y0, rows, shades in (
        (1, a + SLAB + 2, legs[0], (light, mid)),
        (2 * b - 2, a + b + SLAB + 1, legs[1], (light, mid)),
        (xr - 3, b + SLAB + 2, legs[2], (mid, light)),
    ):
        for y in range(y0 - SLAB, y0 + rows):
            canvas.px(x0, y, col['outline'])
            canvas.px(x0 + 1, y, shades[0])
            canvas.px(x0 + 2, y, shades[1])
            canvas.px(x0 + 3, y, col['outline'])
        canvas.px(x0 + 1, y0 + rows, col['outline'])
        canvas.px(x0 + 2, y0 + rows, col['outline'])

    _block(canvas, 0, 0, a, b, SLAB, col)
    canvas.px(1, a + SLAB + 1, col['outline'])  # the lower left corner is a pixel thicker
    return canvas


def office_chair(colors: dict[str, str] | None = None) -> PixelCanvas:
    """
    The measured swivel chair, seen from the front left; `colors` override its colour roles.
    Its cells are a copy of the game's and are kept with the game art (reference.py).
    """
    rows = reference.require('CHAIR_ROWS')
    canvas = PixelCanvas(len(rows[0]), len(rows))
    canvas.draw_sprite(list(rows), reference.CHAIR_COLORS | (colors or {}) | {'.': None}, 0, 0)
    return canvas


MONITOR_COLORS = TABLE_COLORS | {'screen': '#a9d6f5', 'glare': '#e3f3fd'}


def monitor(a: int = 5, b: int = 2, h: int = 10, colors: dict[str, str] | None = None) -> PixelCanvas:
    """
    A boxy monitor standing on its base: a block `b` rows deep whose lower right face, `a`
    rows wide, carries the screen inside a two-pixel bezel.
    """
    col = MONITOR_COLORS | (colors or {})
    xr = 2 * a + 2 * b + 1
    canvas = PixelCanvas(xr + 1, a + b + h + 1)
    _block(canvas, 0, 0, a, b, h, col)
    for x in range(2 * b + 2, xr - 1):
        edge = a + 2 * b - x // 2
        for y in range(edge + 2, edge + h - 1):
            # One diagonal of glare, two pixels wide, from the upper left of the screen.
            glare = (x - 2 * b - 2) + 2 * (y - edge - 2) in (4, 5)
            canvas.px(x, y, col['glare'] if glare else col['screen'])
    return canvas


KEYBOARD_COLORS = TABLE_COLORS | {'top': '#d5dbe2', 'edge': '#aeb7c2', 'face_left': '#c3cad3', 'face_right': '#8f99a6'}


def keyboard(colors: dict[str, str] | None = None) -> PixelCanvas:
    """A keyboard lying along the table's long side: a flat block with two rows of keys."""
    col = KEYBOARD_COLORS | (colors or {})
    a, b = 5, 2
    canvas = PixelCanvas(2 * a + 2 * b + 2, a + b + 3)
    _block(canvas, 0, 0, a, b, 2, col)
    for x in range(4, 2 * a + 1, 2):
        canvas.px(x, a + 1 - x // 2, col['edge'])
        canvas.px(x + 1, a + 2 - x // 2, col['edge'])
    return canvas


class Assembly:
    """
    Furniture put together in space. A position is (u, v, z): on the floor u runs down-right
    and v down-left, one unit being a (2, 1) px step, and z is rows up. The camera looks from
    the +u +v side, so of a box we see the top, the face towards +v (on the left, lit) and the
    face towards +u (on the right, shaded). Parts are painted in the order they are added:
    add them from the back (small u + v) to the front.
    """

    def __init__(self) -> None:
        self._parts: list[tuple[PixelCanvas, int, int]] = []

    @staticmethod
    def at(u: float, v: float, z: float = 0) -> tuple[int, int]:
        """The pixel of a point in space, relative to the pixel of (0, 0, 0)."""
        x, y = 2 * (u - v), u + v - z
        if x != int(x) or y != int(y):
            raise ValueError(f'({u}, {v}, {z}) is off the pixel grid')
        return int(x), int(y)

    def box(self, u: int, v: int, z: int, du: int, dv: int, dz: int, colors: dict[str, str]) -> None:
        """A box from (u, v, z) to (u + du, v + dv, z + dz), drawn by the rules of _block."""
        canvas = PixelCanvas(2 * du + 2 * dv + 2, du + dv + dz + 1)
        _block(canvas, 0, 0, dv, du, dz, colors)
        self.block(canvas, dv, u, v, z + dz)

    def block(self, canvas: PixelCanvas, dv: int, u: int, v: int, z: int) -> None:
        """A canvas drawn by _block with left edge `dv`, its top's back corner at (u, v, z)."""
        x, y = self.at(u, v, z)
        self._parts.append((canvas, x - 2 * dv, y))

    def sprite(self, canvas: PixelCanvas, u: float, v: float, z: float, anchor: tuple[int, int]) -> None:
        """A flat sprite that faces the camera, its `anchor` pixel at (u, v, z)."""
        x, y = self.at(u, v, z)
        self._parts.append((canvas, x - anchor[0], y - anchor[1]))

    def floor_shadow(self, u: int, v: int, du: int, dv: int) -> None:
        canvas = PixelCanvas(2 * du + 2 * dv + 2, du + dv + 1)
        for x, y in footprint(dv, du):
            canvas.px(x, y, FLOOR_SHADOW)
        self.block(canvas, dv, u, v, 0)

    def render(self, origin: tuple[float, float, float] = (0, 0, 0)) -> tuple[PixelCanvas, tuple[int, int]]:
        """The assembled sprite and the pixel in it of `origin`."""
        x0 = min(x for _, x, _ in self._parts)
        y0 = min(y for _, _, y in self._parts)
        canvas = PixelCanvas(max(x + c.w for c, x, _ in self._parts) - x0, max(y + c.h for c, _, y in self._parts) - y0)
        for part, x, y in self._parts:
            canvas.stamp(part, x - x0, y - y0)
        ox, oy = self.at(*origin)
        return canvas, (ox - x0, oy - y0)


TABLE_HEIGHT = 15  # rows from the floor to the top of the measured table


def add_work_table(asm: Assembly, u: int, v: int, du: int, dv: int) -> None:
    """The measured kind of table, `du` x `dv`, with its shadow; its top is at z = TABLE_HEIGHT."""
    asm.floor_shadow(u, v, du, dv)
    asm.block(work_table(dv, du), dv, u, v, TABLE_HEIGHT)


# The swivel chair. Its measures come from the two chairs of Game Dev Story: the free-standing
# one of screenshot 4 (seat 14 px wide and about 8 rows above the floor, a 2 px post, a star
# base 13 px wide) and the ones seen from behind in screenshots 0 and 4, whose back rest is a
# slab 7 to 11 px wide, held above the seat by a strut, that reaches up to the sitter's neck
# and is drawn over the sitter. o outline, g/d/s the greys of the frame.
CHAIR_FABRIC = {
    'outline': '#1f1418', 'top': '#7c88a8', 'edge': '#5f6a8a', 'face_left': '#6a7696', 'face_right': '#4f5a78',
}
CHAIR_FRAME = {'o': '#1f1418', 'g': '#b4b0b2', 'd': '#8a8587', 's': '#5e595b', '.': None}
CHAIR_BASE_ROWS = (
    '.oggdsoosdgo.',
    'odooooodooodo',
    '.o....so...o.',
    '......oo.....',
)
CHAIR_SEAT = 8   # rows from the floor to the top of the seat

# Seen from behind, the chair is laid out the way Pocket Academy 3 draws its swivel chairs
# (furniture.SwivelChair; docs/pixel-art-study.md, 2.16): the kind with a cushion and a back
# held clear of it by a spine, on the base with a caster three columns to either side. The
# colours come from one colour of our own for the fabric, by the game's way of shading a
# material (furniture.colours).
CHAIR_BEHIND = SwivelChair(apart=3, broad=False)
CHAIR_BEHIND_COLORS = colours(CHAIR_BEHIND, top='#7c88a8', frame='metal', shadow=FLOOR_SHADOW)
CHAIR_BACK = 18  # rows from the floor to the top of the back rest
CHAIR_BACK_GAP = 4  # rows between the seat's top and the back rest's lower edge


def swivel_chair(asm: Assembly, u: int, v: int, facing: str, sitter=None, colors: dict[str, str] | None = None) -> None:
    """
    A swivel chair whose 3 x 3 seat has its back corner at (u, v). `facing` is the way its
    sitter looks: '-u' (up-left), '-v' (up-right), '+u' (down-right) or '+v' (down-left).
    `sitter()` adds whoever sits on it and is called between the parts behind and in front of
    them: the back rest of a chair that faces away from the camera is drawn over its sitter.

    A chair that faces away from the camera is CHAIR_BEHIND, standing on the seat's middle and
    mirrored for '-v'; `colors` then gives colours by its roles. One that faces the camera is
    still put together from boxes, and `colors` are those of CHAIR_FABRIC.
    """
    if facing not in ('-u', '-v', '+u', '+v'):
        raise ValueError(f'unknown facing {facing!r}')
    if facing[0] == '-':
        layout = CHAIR_BEHIND.layout()
        foot_x, foot_y = CHAIR_BEHIND.foot
        if facing == '-v':
            last = max(x for x, _ in layout)
            layout, foot_x = {(last - x, y): role for (x, y), role in layout.items()}, last - foot_x
        paint = CHAIR_BEHIND_COLORS | (colors or {})
        rest = {p: role for p, role in layout.items() if role.startswith(('back', 'spine'))}
        asm.sprite(draw(layout, paint), u + 1.5, v + 1.5, 0, (foot_x, foot_y))
        if sitter:
            sitter()
        asm.sprite(draw(rest, paint), u + 1.5, v + 1.5, 0, (foot_x, foot_y))
        return
    fabric = CHAIR_FABRIC | (colors or {})
    post = PixelCanvas(4, 3)
    post.draw_sprite(['osdo'] * 3, CHAIR_FRAME, 0, 0)
    base = PixelCanvas(13, 4)
    base.draw_sprite(list(CHAIR_BASE_ROWS), CHAIR_FRAME, 0, 0)

    def back() -> None:
        # The slab hangs clear of the seat on a strut. Under the worker in the blue cap of
        # screenshot 4 its lower edge is level, on screen, with the seat's top, although it
        # stands at the seat's camera-side edge, three rows further down the screen: in space
        # it starts about four rows above the seat. It hides the sitter's back, not their lap.
        z0, dz = CHAIR_SEAT + CHAIR_BACK_GAP, CHAIR_BACK - CHAIR_SEAT - CHAIR_BACK_GAP
        strut = {'outline': CHAIR_FRAME['o'], 'top': CHAIR_FRAME['g'], 'edge': CHAIR_FRAME['d'],
                 'face_left': CHAIR_FRAME['d'], 'face_right': CHAIR_FRAME['s']}
        if facing[1] == 'u':
            bu = u + 3 if facing == '-u' else u - 1
            asm.box(bu, v + 1, CHAIR_SEAT - 2, 1, 1, CHAIR_BACK_GAP + 2, strut)
            asm.box(bu, v, z0, 1, 3, dz, fabric)
        else:
            bv = v + 3 if facing == '-v' else v - 1
            asm.box(u + 1, bv, CHAIR_SEAT - 2, 1, 1, CHAIR_BACK_GAP + 2, strut)
            asm.box(u, bv, z0, 3, 1, dz, fabric)

    asm.sprite(base, u + 1.5, v + 1.5, 0, (6, 1))
    asm.sprite(post, u + 1.5, v + 1.5, 2, (2, 2))
    if facing[0] == '+':
        back()
    asm.box(u, v, CHAIR_SEAT - 2, 3, 3, 2, fabric)
    if sitter:
        sitter()
    if facing[0] == '-':
        back()
