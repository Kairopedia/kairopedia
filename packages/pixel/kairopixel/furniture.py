"""
Furniture laid out the way Pocket Academy 3 lays out its own (docs/pixel-art-study.md, 2.14).

A piece is a layout of roles: which part each pixel belongs to, such as the top, its back edge,
the first row of the left face, a leg's pipe or the floor shadow. Rules draw the layout, and
the colours are given per role, so one layout serves any material. Pocket Academy 3 paints each
of these roles in one colour; study/furniture.py rebuilds the game's tables from their layout
and their colours by role and compares them pixel by pixel.

Where a role sits along a 2:1 edge matters. An edge rises a row every two columns, so each step
has an outer column (farther from the front corner) and an inner one. The game often gives the
two columns of a step different tones, on the rim and on the faces, and softens the shadow's
edge differently under each. A role name therefore carries its side, 'l' or 'r', and its place
in the step, 'o' or 'i': 'rim_lo' is the rim on the left edge's outer columns. Colours given
for 'rim_lo' and 'rim_li' alike make the step invisible. The step at the front corner, where
the two faces meet, is 'c': the game paints it in the right face's tones on one table, the
left's on another and its own on a third.
"""

from __future__ import annotations
import colorsys
from dataclasses import dataclass
from typing import ClassVar

from .engine import PixelCanvas, parse_color

Point = tuple[int, int]
RGBA = tuple[int, int, int, int]


def tone(base: str | tuple[int, ...], value: float, gloss: bool = False) -> RGBA:
    """
    `base` at `value` times its brightness, shaded the way Pocket Academy 3 shades one material
    (docs/pixel-art-study.md, 2.17; study/tones.py measures it). A darker tone is not quite
    the same colour dimmed: it is a little more saturated, closing about a sixth of the gap to
    full saturation, and its hue moves away from yellow, an orange towards red and a blue
    towards violet, by six to ten degrees at half the brightness. A lighter tone is a tenth
    paler and moves the other way. Greys stay grey. The amounts are fitted to the rims, faces
    and lines of thirteen pieces; they are small, and on some pieces plain dimming comes closer.

    With `gloss` the colour swings further, as on the game's hard shell chair and its gold
    statue: a darker tone closes two thirds of the gap to full saturation and its hue moves
    twenty-five degrees at half the brightness; a lighter tone loses half its saturation and
    moves ten degrees. Read off those two pieces only.
    """
    r, g, b, a = parse_color(base)
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    if s >= 0.08:
        cool = 60 < h * 360 < 240
        if value < 1:
            s += (1 - s) * (0.65 if gloss else 0.15) * min(1, (1 - value) / 0.15)
            h += ((25 if gloss else 10) if cool else -(25 if gloss else 6)) / 360 * min(1, (1 - value) / 0.5)
        else:
            lift = min(1, (value - 1) / 0.1)
            s *= 1 - (0.5 if gloss else 0.1) * lift
            turn = 10 if gloss else 4
            h -= (turn if cool else -turn) / 360 * lift
    r, g, b = colorsys.hsv_to_rgb(h % 1, min(1, s), min(1, v * value))
    return round(r * 255), round(g * 255), round(b * 255), a


# The tones of a frame (legs, posts, casters): the game's greys for bare metal, and for a
# coloured frame its colour at these values.
METAL = {'shine': 239, 'lit': 207, 'shade': 160, 'dim': 132, 'line': 68}
FRAME = {'shine': 1.03, 'lit': 0.9, 'shade': 0.76, 'dim': 0.67, 'line': 0.42}


def colours(piece, gloss: bool = False, **materials: str | tuple[int, ...] | None) -> dict[str, RGBA | None]:
    """
    A colour for each of a piece's roles from one colour per material: the piece's TONES name,
    for the roles that start with a prefix, the material and how bright it is there (the values
    are the middle of what the game's pieces show, see study/tones.py). A frame's material may
    be 'metal'. A role whose value is None is not drawn. With `gloss` the materials other than
    the frame are shaded as glossy ones (see tone). The material 'white' is a speck of light.
    """
    out: dict[str, RGBA | None] = {}
    for role in set(piece.layout().values()):
        prefix, material, value = next(t for t in piece.TONES if role.startswith(t[0]))
        given = (255, 255, 255, 255) if material == 'white' else materials[material]
        if value is None or given is None:
            out[role] = None
        elif isinstance(value, str):
            out[role] = (METAL[value],) * 3 + (255,) if given == 'metal' else tone(given, FRAME[value])
        else:
            out[role] = tone(given, value, gloss and material != 'shadow')
    return out


@dataclass(frozen=True)
class Table:
    """
    A table in 2:1 view: a slab on legs over its own shadow.

    The top is a diamond. Its back corner is at row 0, its left corner `a` rows lower at the
    left of the piece, and its right corner `b` rows lower at the right; the piece is 2a + 2b + 2
    columns wide. On the sides named in `wide` ('', 'l', 'r' or 'lr') the steps of the top's
    back edge fall a column further out, which makes the back corner three columns wide. Down
    each column of the slab come the back edge, the top, the rim (the top's front edge), `slab`
    rows of face and the line that closes the slab. With `deep` the top runs a row lower before
    its rim, as on the game's white tables.

    The corners are not steps like the others. The outermost column is 'side', slab + 1 rows
    from the corner's row. The column next to it stands a row higher than the step beside it:
    its line is a row higher, the faces that still fit come above the line, and where the back
    edge meets it lies 'corner'. With `blunt` the step at the front corner loses its last row of
    face, so its line is level with the steps on either side. With `cut` the right 'side' column
    is left off, as on the pieces the game draws against the edge of its image.

    The left and right legs stand `inset` columns in from the ends and the front leg at the
    front corner; a `joined` table is two tables end to end along the front left edge, and where
    they meet stand the front leg of one and the left leg of the other, a column in common. Each
    leg starts under the slab and ends `legs` rows below the top's front edge at its column,
    the left, front and right legs each as many rows further as `stagger` says. `foot` is the
    kind of leg:

    - 'flat' and 'point' are a pipe between two line columns, ending in a row across the three
      columns or in one pixel under the pipe. A left leg stands in the table's shade and the
      others in the light, so their pipes have roles of their own ('leg_pipe' and
      'leg_pipe_lit'), and so have the first two rows of a pipe, darker where it leaves the
      slab, and the left line of a leg in the light ('leg_edge_lit'). On a desk with a metal
      frame the slab's last rows are the frame: the legs run up `through` them to the board,
      and the columns at the two ends show the board alone. With `rail` a bar joins the feet
      of the left and front legs along the floor.
    - 'post' is a square wooden leg: its lit face between its outline, on the outside, and its
      dark face. The lit face ends in 'post_foot'.
    - 'none' is no legs at all: the slab stands on the floor, and is a counter or a cabinet.
      Its rows of face are then the bands of its front, a role to each row, and it casts no
      shadow.

    The shadow is drawn first, so the slab and the legs cover what they hide. Its front edges
    are the top's, `drop` rows lower; on the sides named in `spill` their steps fall a column
    further out. Its back edges are the top's too, or with `tucked` they rise from the feet of
    the left and right legs, so the shadow lies between the legs. The row under the shadow is
    its softened edge, 'shadow_lo' to 'shadow_ri'.

    A seam is a line across the top along one of its two directions, two columns to a row like
    the edges. Where two `joined` tables meet a seam runs from the middle of the front left
    edge to the back right edge. A top of `planks` boards has a seam between each two, along
    the longer side, and every other board is a tone apart ('top_alt').
    """
    a: int
    b: int
    slab: int = 2
    deep: bool = False
    blunt: bool = False
    cut: bool = False
    wide: str = ''
    joined: bool = False
    inset: int = 2
    legs: int = 6
    stagger: tuple[int, int, int] = (0, 0, 0)
    foot: str = 'flat'
    through: int = 0
    rail: bool = False
    drop: int = 7
    spill: str = ''
    tucked: bool = False
    planks: int = 1

    TONES: ClassVar = (
        ('shadow_', 'shadow', None), ('shadow', 'shadow', 1), ('seam', 'top', 0.8), ('top_alt', 'top', 0.94),
        ('leg_pipe1', 'frame', 'dim'), ('leg_pipe2', 'frame', 'shade'), ('leg_pipe_lit', 'frame', 'lit'),
        ('leg_pipe', 'frame', 'shade'), ('leg_', 'frame', 'line'),
        ('post_lit', 'frame', 'dim'), ('post_foot', 'frame', 'dim'), ('post_', 'frame', 'line'),
        ('rail_line', 'frame', 'line'), ('rail', 'frame', 'dim'),
        ('top', 'top', 1), ('rim', 'top', 1.04), ('face1_l', 'top', 0.76), ('face1', 'top', 0.82), ('face2_l', 'top', 0.68),
        ('face2', 'top', 0.78), ('face', 'top', 0.66), ('line', 'top', 0.53), ('side', 'top', 0.53),
        ('back', 'top', 0.6), ('corner', 'top', 0.6),
    )

    @property
    def width(self) -> int:
        return 2 * self.a + 2 * self.b + 2 - self.cut

    def back(self, x: int) -> int:
        """The row of the top's back edge in column x."""
        left = self.a - (x + ('l' in self.wide)) // 2
        right = (x - 2 * self.a - ('r' in self.wide)) // 2
        return max(left, right, 0)

    def edge(self, x: int) -> int:
        """The first row below the top's diamond in column x."""
        return self.a + x // 2 if x < 2 * self.b else self.a + 2 * self.b - x // 2

    def place(self, x: int) -> str:
        """The side of column x, 'l' or 'r', and its place in its 2:1 step, 'o' or 'i'."""
        side = 'l' if x < 2 * self.b else 'r'
        outer = (x % 2 == 0) == (side == 'l')
        return side + ('o' if outer else 'i')

    def column(self, x: int) -> list[str]:
        """The slab's roles down column x, from the row of its back edge."""
        ends = {0: 'l', 2 * self.a + 2 * self.b + 1: 'r'}
        if x in ends:
            return ['side_' + ends[x]] * (self.slab + 1)
        beside = {1: 'l', 2 * self.a + 2 * self.b: 'r'}
        if x in beside:
            side = beside[x]
            fit = max(0, min(self.slab, self.deep + self.slab - 1))
            faces = [f'face{k}_{side}o' for k in range(self.slab - fit + 1, self.slab + 1)]
            return ['corner_' + side] + faces + [f'line_{side}o']
        front = x in (2 * self.b, 2 * self.b + 1)
        place = 'c' if front else self.place(x)
        rim = self.edge(x) - 1 + self.deep
        faces = self.slab - (self.blunt and front and self.slab > 0)
        return (['back'] + ['top'] * (rim - self.back(x) - 1) + ['rim_' + place]
                + [f'face{k + 1}_{place}' for k in range(faces)] + ['line_' + place])

    def feet(self) -> list[tuple[int, bool, int]]:
        """Each leg, left to right: its middle column, whether it stands in the light, its last row."""
        left, front, right = self.stagger
        found = [(self.inset, False, left)]
        if self.joined:
            found += [(self.b, True, left), (self.b + 2, False, left)]
        found += [(2 * self.b, True, front), (self.width - 1 - self.inset, True, right)]
        return [(x, lit, self.edge(x) + self.legs + more) for x, lit, more in found]

    def shadow(self) -> dict[Point, str]:
        """The shadow and its softened edge, before anything covers them."""
        (left, _, left_foot), *_, (right, _, right_foot) = self.feet()
        reach = self.foot == 'point'  # a pointed foot is a row past the leg's end
        roles: dict[Point, str] = {}
        for x in range(1, self.width):
            side = 'l' if x < 2 * self.b else 'r'
            out = (side in self.spill) * (1 if side == 'l' else -1)
            high = self.back(x) + self.drop
            if self.tucked:
                high = max(high, left_foot - reach - (x - left + 1) // 2, right_foot - reach - (right - x - 2) // 2)
            low = self.edge(x + out) + self.drop
            for y in range(high, low + 1):
                roles[x, y] = 'shadow'
            if high <= low + 1:
                roles[x, low + 1] = 'shadow_' + self.place(x + out)
        return roles

    def layout(self) -> dict[Point, str]:
        last = self.width - 1
        roles = {} if self.foot == 'none' else self.shadow()
        # The slab, column by column.
        full = 2 * self.a + 2 * self.b + 1
        bottom, under = {}, {}
        for x in range(last + 1):
            column = self.column(x)
            # Where a leg leaves the slab in this column: the end columns stop at the board.
            board = len(column) - self.through
            if x in (0, 1, full - 1, full):
                column = column[:max(1, board)]
                board = len(column)
            for y, role in enumerate(column, self.back(x)):
                roles[x, y] = role
            bottom[x], under[x] = y, self.back(x) + board
        # The seams, by a pixel's rows from the top's back left edge and from its back right edge.
        long, span = ('right', 2 * self.a) if self.b >= self.a else ('left', 2 * self.b)
        marks = [round(span * k / self.planks) for k in range(1, self.planks)]
        for (x, y), role in list(roles.items()):
            if role != 'top':
                continue
            step = x // 2 - self.a
            from_left, from_right = y + step, y - step
            across = from_right if long == 'right' else from_left
            if (self.joined and from_left == self.b) or across in marks:
                roles[x, y] = 'seam'
            elif sum(across > m for m in marks) % 2:
                roles[x, y] = 'top_alt'
        feet = [] if self.foot == 'none' else self.feet()
        for middle, lit, foot in feet:
            columns = [(x, dx) for dx in (-1, 0, 1) if 0 <= (x := middle + dx) <= last]
            if self.foot == 'post':
                # The outline is on the outside: at the right of the right leg, at the left of the others.
                faces = ('post_edge', 'post_lit', 'post_dark')[::-1 if middle > 2 * self.b else 1]
                for x, dx in columns:
                    for y in range(under[x], foot + 1):
                        roles[x, y] = faces[dx + 1]
                roles[middle, foot] = 'post_foot'
                continue
            for x, dx in columns:
                for n, y in enumerate(range(under[x], foot), 1):
                    pipe = 'leg_pipe' + (str(n) if n < 3 else '') + '_lit' * lit
                    roles[x, y] = ('leg_edge' + '_lit' * lit, pipe, 'leg_edge')[dx + 1]
                if dx == 0 or self.foot == 'flat':
                    roles[x, foot] = 'leg_foot'
        if self.rail and feet:
            (left, _, foot), front = feet[0], feet[-2][0]
            for x in range(left + 1, front - 1):
                roles[x, foot - 2] = roles[x, foot - 1] = 'rail'
                roles[x, foot] = 'rail_line'
        return roles


def ground(last: int, front: int, tip: int, left_foot: int, right_foot: int, top, spill: bool = False) -> dict[Point, str]:
    """
    The shadow under a chair: a diamond across the piece, lowest under the front leg.

    Left of the front leg's column `front` its lower edge falls a row every two columns from
    the left foot's row (the steps a column further left with `spill`); from there on it rises
    again to the right foot's row at column `tip`. `top(x)` is the first row to fill in a
    column; what stands on the shadow is drawn over it. The row under the shadow is its
    softened edge, under the column of each step nearer the front leg ('shadow_soft_i') or the
    other ('shadow_soft_o').
    """
    roles: dict[Point, str] = {}
    for x in range(min(tip, last) + 1):
        near = x < front
        low = left_foot + (x + spill) // 2 if near else right_foot + (tip - x) // 2
        for y in range(top(x), low + 1):
            roles[x, y] = 'shadow'
        if x != front:
            roles[x, low + 1] = 'shadow_soft_' + 'oi'[(x + spill if near else tip - x) % 2]
    return roles


@dataclass(frozen=True)
class Counter(Table):
    """
    A counter or a cabinet: a table's slab that stands on the floor (docs/pixel-art-study.md,
    2.17). Pocket Academy 3's home economics counter is one, down to five pixels of 454.

    What the table's rules leave out is how its front is painted. The face towards the lower
    right is the lit one, in the body's own colour: its first row is darker, in the shade of
    the top; two rows down a groove runs along it; `doors` columns apart a line a little
    darker divides it into doors (the kitchen counter's are three columns wide). The face
    towards the lower left is a step darker all over. The top is another material than the
    body, and its front edge is a dark line of its own colour.
    """
    slab: int = 8
    foot: str = 'none'
    doors: int = 4

    TONES: ClassVar = (
        ('seam', 'top', 0.8), ('top_alt', 'top', 0.94), ('top', 'top', 1), ('rim', 'top', 0.62),
        ('back', 'top', 0.6), ('corner', 'top', 0.6), ('divider', 'body', 0.92),
        ('face1_l', 'body', 0.66), ('face3_l', 'body', 0.62), ('face1_', 'body', 0.9), ('face3_', 'body', 0.78),
        *((f'face{k}_l', 'body', 0.77) for k in range(1, 13)), ('face', 'body', 1),
        ('line', 'body', 0.5), ('side', 'body', 0.5),
    )

    def layout(self) -> dict[Point, str]:
        roles = super().layout()
        for (x, y), role in list(roles.items()):
            if role.startswith('face') and role[-2] == 'r' and int(role[4:role.index('_')]) > 3:
                if self.doors and (x - 2 * self.b) % self.doors == self.doors - 1:
                    roles[x, y] = 'divider'
        return roles


@dataclass(frozen=True)
class Chair:
    """
    A straight chair in 2:1 view, seen from behind: its back stands nearest, on the right, and
    its seat runs away to the left.

    The seat is a slab like a table's, of which the back left edge, the top and the front left
    face show: its left corner is at the left of the piece, `seat` rows below the top of the
    back, and its front left edge runs down `depth` steps to the front post. Each step has a
    rim on its outer column, a row of face and a line, as on a table, and with `apron` a row of
    the frame between the face and the line, darker at its ends. With `corner` the left corner
    is a column of its own ('seat_side') before the first step.

    Two posts carry the back: the front post at the seat's front corner and the right post
    `width` steps to its right. From the seat's underside down a post is a leg, a pipe between
    two line columns like a table's, the left line lighter on a leg in the light; its foot is
    a row across the three columns ('flat'), each taking after the column above, or one pixel
    under the pipe ('point'). The right post's first three rows are its 'post_head', lighter on
    the metal chairs; its last row ('post_low') and the front leg's last two rows
    ('leg_pipe_lit_low') are darker. A
    third leg stands under the seat's left corner, in the shade. `feet` are the rows of the
    left, front and right legs' feet.

    Here the back is a rail across the two posts: a line, a row of the back's own colour and a
    lighter row under it, each falling a row every two columns to the left. Under the rail a
    post is a lit face with a dark side towards the other post, down to the seat's underside,
    and the rail's left end is three rows of 'back_end' on the front post's left line. What
    shows between the posts is 'between'. With `outlined` a line column closes the piece at the
    right and another closes the back at the left, from the rail down to the seat.

    The shadow is the diamond of `ground`, reaching `reach` columns past the right leg; under
    the seat it shows between the left leg and the front post, and beyond that between the
    posts.
    """
    depth: int = 3
    width: int = 2
    seat: int = 8
    corner: bool = True
    apron: bool = False
    outlined: bool = True
    foot: str = 'flat'
    feet: tuple[int, int, int] = (14, 16, 14)
    spill: bool = True
    reach: int = 0

    TONES: ClassVar = (
        ('shadow_soft', 'shadow', None), ('shadow', 'shadow', 1),
        ('seat_top', 'top', 1), ('seat_rim', 'top', 1.04), ('seat_face', 'top', 0.76), ('seat_apron', 'frame', 'lit'),
        ('seat_back', 'top', 0.6), ('seat_', 'top', 0.53),
        ('rail_line', 'top', 0.6), ('rail_under', 'frame', 'lit'), ('rail_shade', 'frame', 'line'), ('rail', 'top', 1.04),
        ('back_end', 'top', 0.9), ('gap', 'top', 0.72), ('between', 'top', 0.65),
        ('post_top', 'frame', 'shine'), ('post_lit', 'frame', 'lit'), ('post_head', 'frame', 'lit'),
        ('post_low', 'frame', 'shade'), ('post_', 'frame', 'line'),
        ('leg_pipe1', 'frame', 'dim'), ('leg_pipe2', 'frame', 'shade'), ('leg_pipe_lit_low', 'frame', 'shade'),
        ('leg_pipe_lit', 'frame', 'lit'), ('leg_pipe', 'frame', 'shade'), ('leg_', 'frame', 'line'),
    )

    @property
    def front(self) -> int:
        """The column of the front post's lit face."""
        return 2 * self.depth + self.corner

    @property
    def right(self) -> int:
        return self.front + 2 * self.width

    @property
    def last(self) -> int:
        return self.right + self.outlined

    @property
    def under(self) -> int:
        """The row of the line under the seat's front corner."""
        return self.seat + self.depth + 1 + self.apron

    @property
    def closed(self) -> int:
        """The first column where the back hides the seat."""
        return self.front - 1 - self.outlined

    def shadow_top(self, x: int) -> int:
        return self.seat + 2 if x < self.front else self.under + 1

    def layout(self) -> dict[Point, str]:
        left_foot, _, right_foot = self.feet
        roles = ground(self.last, self.front, self.right + self.reach, left_foot, right_foot, self.shadow_top, self.spill)
        roles.update(self.seat_and_leg())
        roles.update(self.back())
        return roles

    def seat_and_leg(self) -> dict[Point, str]:
        """The seat, a step at a time, and the leg under its left corner."""
        seat, front = self.seat, self.front
        roles: dict[Point, str] = {}
        bottom = {}
        if self.corner:
            roles[0, seat] = roles[0, seat + 1] = 'seat_side'
            bottom[0] = seat + 1
        for x in range(self.corner, front):
            edge = seat - (x + 1) // 2
            face = seat + (x + 2 - self.corner) // 2
            place = 'io'[(x % 2 == 1) == self.corner]
            column = {edge: 'seat_back', **{y: self.top(x, y) for y in range(edge + 1, face)}}
            if place == 'o' and face - 1 > edge:
                column[face - 1] = 'seat_rim'
            column[face] = 'seat_face_' + place
            line = face + 1
            if self.apron and x > 1:
                column[line] = 'seat_apron_end' if x == 2 else 'seat_apron_' + place
                line += 1
            column[line] = 'seat_line_' + place
            bottom[x] = line
            # Before the back all of it shows; under the back's left line what is below the
            # seat's corner; in the front post's left column what is above it.
            for y, role in column.items():
                if x < self.closed or (y < seat if x == front - 1 else y > seat):
                    roles[x, y] = role
        foot = self.feet[0]
        for dx in (-1, 0, 1):
            for n, y in enumerate(range(bottom[1 + dx] + 1, foot), 1):
                roles[1 + dx, y] = 'leg_edge' if dx else 'leg_pipe' + (str(n) if n < 3 else '')
            if dx == 0 or self.foot == 'flat':
                roles[1 + dx, foot] = 'leg_foot_edge' if dx else 'leg_foot'
        return roles

    def top(self, x: int, y: int) -> str:
        """The role of a pixel of the seat's top."""
        return 'seat_top'

    def lit(self, post: str, x: int, first: int, foot: int) -> dict[Point, str]:
        """A post's lit face from row `first` down into its leg and foot."""
        roles: dict[Point, str] = {}
        for y in range(first, foot):
            if post == 'r':
                roles[x, y] = 'post_head' if y < first + 3 else 'post_low' if y == foot - 1 else 'post_lit_r'
            else:
                roles[x, y] = 'post_lit_f' if y <= self.seat else 'leg_pipe_lit' + '_low' * (y >= foot - 2)
        roles[x, foot] = 'leg_foot'
        return roles

    def back(self) -> dict[Point, str]:
        """The rail, the two posts under it and the legs they run down into."""
        front, right, last, seat, under = self.front, self.right, self.last, self.seat, self.under
        _, front_foot, right_foot = self.feet
        roles: dict[Point, str] = {}

        def rail(x: int) -> int:
            return (right + 1 - x) // 2

        for x in range(self.closed, last + 1):
            roles[x, rail(x)] = 'rail_line'
        if self.outlined:
            roles[last, rail(last) + 1] = 'rail_line'
        for x in range(front - 1, right + 1):
            roles[x, rail(x) + 1] = 'rail'
        for x in range(front + 1, right):
            roles[x, rail(x) + 2] = 'rail_under'
        roles[front + 2, rail(front + 2) + 3] = 'rail_shade'
        roles[front + 2, rail(front + 2) + 4] = 'gap'
        for y in range(rail(front + 2) + 5, under):
            roles[front + 2, y] = 'between'
        if self.outlined:
            for y in range(rail(self.closed) + 1, seat + 1):
                roles[self.closed, y] = 'rail_line'

        for post, foot, name in ((front, front_foot, 'f'), (right, right_foot, 'r')):
            roles[post, rail(post) + 2] = 'post_top'
            roles.update(self.lit(name, post, rail(post) + 3, foot))
            for dx in (-1, 1):
                x = post + dx
                if x > last:
                    continue
                inner = (dx > 0) == (name == 'f')  # the side towards the other post
                if inner:
                    for y in range(rail(x) + 3, under):
                        roles[x, y] = f'post_dark_{name}'
                elif name == 'f':
                    for y in range(rail(x) + 2, seat):
                        roles[x, y] = 'back_end'
                    for y in range(seat, under):
                        roles[x, y] = 'post_edge'
                for y in range(under if inner or name == 'f' else rail(x) + 2, foot):
                    roles[x, y] = 'leg_edge' + '_lit' * (dx < 0)
                if self.foot == 'flat':
                    roles[x, foot] = 'leg_foot_edge' + '_lit' * (dx < 0)
        return roles


@dataclass(frozen=True)
class SlatChair(Chair):
    """
    A cushioned chair seen from behind, its back an arch filled with upright slats: the
    cafeteria's chair in Pocket Academy 3, the other way round from FacingChair.

    The seat, the legs and the shadow are Chair's: a seat with no corner column, an apron under
    the cushion, pipes on pointed feet. The back differs. Its top is FacingChair's arch, flat
    over the middle and cut off at 45 degrees at both ends, with the frame inside the flat
    part, brightest where it turns. The back leans: above the seat the front post stands a
    column to the right of its leg. Between the posts stand gaps and slats in turn, down to
    the line where the back meets the seat, which rises a row every two columns to the right.
    A slat is lighter in its first row; a gap is darkest in its middle, with a lighter first
    row and a dimmer row above its last. The row above the line is the back's base, on slats
    and gaps alike. The cushion's top is banded along the diagonal, brightest at the front left
    and darker in two steps towards the back ('seat_top', 'seat_top_mid', 'seat_top_far').
    """
    width: int = 3
    seat: int = 5
    corner: bool = False
    apron: bool = True
    foot: str = 'point'
    feet: tuple[int, int, int] = (11, 13, 11)
    spill: bool = False
    reach: int = 1

    @property
    def closed(self) -> int:
        return self.front - 1

    def shadow_top(self, x: int) -> int:
        return self.under + (x in (0, self.last))

    def top(self, x: int, y: int) -> str:
        across = x - (y - self.seat)
        return 'seat_top' if across <= self.depth else 'seat_top_mid' if across <= self.depth + 2 else 'seat_top_far'

    def back(self) -> dict[Point, str]:
        front, right, last, seat, under = self.front, self.right, self.last, self.seat, self.under
        _, front_foot, right_foot = self.feet
        roles: dict[Point, str] = {}

        def arch(x: int) -> int:
            return max(0, front + 3 - x, x - (right - 1))

        def line(x: int) -> int:
            return under - (x - front - 1) // 2

        for x in range(front + 1, last + 1):
            roles[x, arch(x)] = 'back_line'
        roles[front, arch(front + 1)] = 'seat_back'  # the seat's back edge ends at the arch's foot
        for x in range(front + 3, right):
            roles[x, 1] = 'back_frame_turn' if x == front + 3 else 'back_frame'

        # Gaps and slats in turn, from under the arch (or the leaning post) down to the line.
        for x in range(front + 1, right):
            gap = (x - front) % 2 == 1
            rows = range(seat if x == front + 1 else arch(x) + 1 + (arch(x) == 0), line(x))
            for y in rows:
                if y == rows[-1]:
                    roles[x, y] = 'back_base_gap' if gap else 'back_base'
                elif y == rows[0]:
                    roles[x, y] = 'gap_top' if gap else 'slat_top'
                else:
                    roles[x, y] = 'slat' if not gap else 'gap_end' if y == rows[-2] else 'gap'
            roles[x, line(x)] = 'back_line'

        # The front post: leaning above the seat, then down its leg, the apron across its line.
        for y in range(arch(front + 1) + 1, seat):
            roles[front, y] = 'back_line'
            roles[front + 1, y] = 'post_lit_f'
        roles.update(self.lit('f', front, seat, front_foot))
        for y in range(seat, front_foot):
            roles[front - 1, y] = 'seat_apron_end' if y == under - 1 else 'leg_edge_lit'
        for y in range(under + 1, front_foot):
            roles[front + 1, y] = 'leg_edge'

        # The right post, straight from the arch to its foot.
        roles[right, arch(right) + 1] = 'post_top'
        roles.update(self.lit('r', right, arch(right) + 2, right_foot))
        for y in range(line(right - 1) + 1, right_foot):
            roles[right - 1, y] = 'leg_edge_lit'
        for y in range(arch(last) + 1, right_foot):
            roles[last, y] = 'leg_edge'
        return roles

@dataclass(frozen=True)
class FacingChair:
    """
    A cushioned chair in 2:1 view, seen from the front: its back stands farthest, on the left,
    and its seat comes forward to the right. Read off the cafeteria's chair, the one chair of
    this kind in Pocket Academy 3, so nothing here is known to hold for another size.

    The seat is a slab like a table's with both its front faces showing. The left face falls
    `depth` steps from the left post to the front corner: each step a rim on the top, a row of
    cushion, a row of the frame under it ('seat_apron') and a line. The right face rises
    `width` steps from the front corner, the corner's step included: a row of cushion, under it
    a darker pixel and the line, and the seat's underside between the legs. The seat's back
    right edge shows as 'seat_back' beyond the back.

    The back is an upright panel `back` columns wide between the left post and its own dark
    side, under an arch: flat over its middle and cut off at 45 degrees at both ends. The
    light comes from the upper left, so inside the line runs the frame, brightest where it
    turns, and the panel's colour is banded along the diagonal: a shine, then light, then the
    cushion's own colour, with a shaded column beside the post below the arch. Where the panel
    meets the seat lies 'crease'.

    The legs are a table's pipes on pointed feet: the left post runs down into the left leg,
    the others stand under the front and right corners, and `feet` are the rows of the three
    feet. The shadow is the diamond of `ground`, across the whole piece.
    """
    depth: int = 3
    width: int = 3
    back: int = 6
    seat: int = 8
    feet: tuple[int, int, int] = (13, 15, 13)

    def layout(self) -> dict[Point, str]:
        seat, front = self.seat, 2 * self.depth + 1
        right = front + 2 * self.width - 2  # the right leg's pipe
        side = self.back + 2                # the panel's dark side
        low = seat + self.depth - 1         # the cushion's row at the front corner
        left_foot, front_foot, right_foot = self.feet
        roles = ground(right + 2, front, right + 2, left_foot, right_foot,
                       lambda x: seat + 4 + (x in (0, right + 1, right + 2)))

        # The back: the arch, the frame inside it and the panel banded along the diagonal.
        def arch(x: int) -> int:
            return max(0, 4 - x, x - (side - 2))

        def crease(x: int) -> int:
            return seat - x // 2 + 1

        for x in range(1, side + 1):
            roles[x, arch(x)] = 'line'
        roles[1, arch(1) + 1] = 'line'
        for x in range(2, side):
            first = arch(x) + 1
            if x < side - 1:  # the frame shows on the side the light comes from
                roles[x, first] = 'back_frame_turn' if x + first == 5 else 'back_frame'
                first += 1
            if x == 2:
                roles[x, first] = 'back_frame'
                first += 1
            for y in range(first, crease(x)):
                roles[x, y] = ('back_shade' if x == 2 else 'back_shine' if x + y <= 6
                               else 'back_light' if x + y <= 8 else 'back')
            if x > 2:
                roles[x, crease(x)] = 'crease'
        for y in range(arch(side) + 1, seat - 1):
            roles[side, y] = 'back_side'

        # The seat's top, from the crease or its back right edge down to the rim.
        for x in range(3, right + 1):
            first = crease(x) + 1
            if x >= side:
                first = seat - 1 + (x - side) // 2
                if x > side:
                    roles[x, first - 1] = 'seat_back'
            rim = seat + (x - 1) // 2 - 1 if x < front else low - (x - front) // 2 - (x == front)
            for y in range(first, rim + (x > front)):
                roles[x, y] = 'seat_top'

        # The left face, a step at a time: rim, cushion, apron, line.
        for x in range(2, front):
            place, row = 'io'[x % 2], seat + (x - 1) // 2
            if x > 3:
                roles[x, row - 1] = 'seat_rim_' + place
            roles[x, row] = 'seat_face_' + place
            roles[x, row + 1] = 'seat_apron_end' if x == 2 else 'seat_apron_' + place
            roles[x, row + 2] = 'line'
        roles[2, seat + 3] = 'line'

        # The right face, from the front corner's step up to the right corner.
        for x in range(front, right + 2):
            row, outer = low - (x - front) // 2, (x - front) % 2 == 0
            if x == front:
                roles[x, row - 1] = 'seat_rim_i'
            roles[x, row] = 'seat_face_r' + 'oi'[not outer]
            if x == front:
                roles[x, row + 1] = 'line'
            elif outer:
                roles[x, row + 1] = 'seat_side_r'
                roles[x, row + 2] = 'line' if x == right else 'seat_under'
            else:
                roles[x, row + 1] = 'line' if x > front + 1 else 'seat_under'
                if front + 1 < x < right:
                    roles[x, row + 2] = 'seat_under'
        roles[right + 1, low - self.width + 3] = 'line'

        # The left post and the three legs, pipes on pointed feet.
        for y in range(arch(1) + 2, left_foot):
            roles[0, y] = 'leg_edge'
            roles[1, y] = 'back_frame' if y < seat else 'leg_pipe'
        for y in range(seat + 2, left_foot):
            roles[2, y] = 'leg_edge'
        for pipe, foot, top in ((front, front_foot, low + 2), (right, right_foot, low - self.width + 4)):
            for y in range(top, foot):
                roles[pipe, y] = 'leg_pipe_lit'
            for dx in (-1, 1):
                for y in range(low + 2 if dx < 0 or pipe == front else top - 2, foot):
                    roles[pipe + dx, y] = 'leg_edge'
        for pipe, foot in zip((1, front, right), self.feet):
            roles[pipe, foot] = 'leg_foot'
        return roles


@dataclass(frozen=True)
class SwivelChair:
    """
    A swivel chair in 2:1 view, seen from behind: a back and a seat with rounded corners on a
    pedestal between two casters. Read off the computer room's chair and the CALL room's,
    which share an outline.

    The back is a panel `span` columns wide between its two lines, the left one `left` columns
    in from the left of the piece. Its top edge falls a row every two columns to the left and
    both its corners are rounded: with `tip` the right one is a single pixel, and the left line
    starts a row under the edge. Inside the top edge runs the rim, the lightest row; the first
    column is the panel's lit edge and the last its far side; a band of glow follows the rim
    near the left corner. The lines around the right corner have a role of their own
    ('back_line_tip').

    The seat shows left of the back, three rows under the left line's top: its back edge rises
    one to one from the left of the piece and then runs level to the back; its front left edge
    is a rim that falls a row every two columns, the seat's top above it and its face below.

    With `bucket` back and seat are one shell. The left line steps a column right and runs two
    rows on into the seat, and under the back the shell is banded along the diagonal: two
    bands of light, the shine, and three bands back down to the back's own colour. Without it
    the seat is a cushion a row thicker at the left, and the back stands clear of it: a line
    closes the back a row above the cushion, the cushion's top and its shaded right face meet
    along the diagonal, and a spine with a dark side joins the two near the right.

    The base hangs under the seat's middle. Under the seat is the hub, a row of line and
    lighter pixels in turn. The pedestal is a pipe between two line columns like a table's
    leg, `stem` rows and a foot, its left line giving way two rows down ('stem_edge_low'). A
    caster stands three columns to its left, in the shade, and another `apart` columns to its
    right, in the light: a lit pixel between two lines over a foot two columns wide, or three
    with `broad`. The shadow is a row across the base under the casters, and beside the
    pedestal's foot where that is lower.
    """
    left: int = 4
    span: int = 6
    tip: bool = True
    bucket: bool = False
    stem: int = 3
    apart: int = 4
    broad: bool = True

    TONES: ClassVar = (
        ('shadow', 'shadow', 1), ('stem_edge_low', 'shadow', 1),
        ('back_line_under', 'top', 0.48), ('seat_line_under', 'top', 0.48), ('back_line_top', 'top', 0.6),
        ('back_line', 'top', 0.53), ('seat_line', 'top', 0.53), ('line', 'top', 0.53), ('shell_line', 'top', 0.6),
        ('back_rim', 'top', 1.08), ('seat_rim', 'top', 1.08), ('shell_shine', 'top', 1.08),
        ('back_edge', 'top', 1), ('seat_top', 'top', 1), ('shell', 'top', 1.03),
        ('seat_face_r', 'top', 0.82), ('seat_face', 'top', 0.72), ('back', 'top', 0.8),
        ('spine_side', 'frame', 'line'), ('spine', 'frame', 'shade'),
        ('base_line', 'frame', 'line'), ('base_hub', 'frame', 'dim'), ('caster_lit', 'frame', 'lit'), ('caster', 'frame', 'shade'),
        ('leg_pipe1', 'frame', 'shade'), ('leg_pipe', 'frame', 'lit'), ('leg_foot', 'frame', 'dim'),
    )

    @property
    def right(self) -> int:
        """The column of the back's right line."""
        return self.left + self.span + 1

    def top(self, x: int) -> int:
        """The row of the back's top edge in column x."""
        return (self.right - 1 - x + self.tip) // 2 + (x == self.left)

    @property
    def seat(self) -> int:
        """The row where the seat's back edge meets the back."""
        return self.top(self.left) + 3

    @property
    def foot(self) -> Point:
        """The pixel of the pedestal's foot, where the chair stands on the floor."""
        return self.left + 2, self.seat + 7 + self.stem

    def layout(self) -> dict[Point, str]:
        roles = self.base()
        roles.update(self.shell())
        return roles

    def base(self) -> dict[Point, str]:
        (c, foot), h, k = self.foot, self.seat + 6, self.apart
        roles: dict[Point, str] = {}
        for x in range(c - 4, c + k + 2):
            roles[x, h + 3] = 'shadow'
        if foot > h + 3:
            for dx in (-2, 2, 3):
                roles[c + dx, foot] = 'shadow'
        # The hub, and the casters' tops showing over it.
        for x in range(c - 3, c + k + 1):
            roles[x, h] = 'base_line' if x in (c - 3, c - 1, c + 1, c + k) else 'base_hub'
        roles[c - 3, h - 1] = roles[c + k, h - 1] = 'base_line'
        # The casters: a lit pixel between two lines, over a foot.
        for x in range(c - 4, c + k + 2):
            roles[x, h + 1] = 'base_line'
        roles[c - 3, h + 1], roles[c + k, h + 1] = 'caster', 'caster_lit'
        for x in (c - 4, c - 3, c + k, c + k + 1):
            roles[x, h + 2] = 'base_line'
        for x in (c - 2, c + k - 1):
            roles[x, h + 2] = 'base_line' if self.broad else 'shadow'
        roles[c + 2, h + 2] = 'shadow'
        # The pedestal.
        for n, y in enumerate(range(h + 1, foot), 1):
            roles[c, y] = 'leg_pipe' + (str(n) if n < 3 else '') + '_lit'
        roles[c, foot] = 'leg_foot'
        for y in range(h, foot + 1):
            roles[c + 1, y] = 'base_line'
            if y >= h + 2:
                roles[c - 1, y] = 'stem_edge_low'
        return roles

    def shell(self) -> dict[Point, str]:
        left, right, top, seat = self.left, self.right, self.top, self.seat
        thick = not self.bucket
        roles: dict[Point, str] = {}

        # The back's panel: rim, lit edge, far side, glow and its own colour.
        for x in range(left + 1, right):
            for y in range(top(x) + 1, seat + 1):
                roles[x, y] = ('back_edge' if x == left + 1 else 'back_rim' if y == top(x) + 1
                               else 'back_side' if x == right - 1
                               else 'back_glow' if x + y <= left + top(left) + 3
                               else 'shell_top' if self.bucket and y == seat and x >= left + 3 else 'back')

        # The seat left of the back: top, rim and face down each column.
        for x in range(1, left + 2):
            first = seat + 2 if x == 1 else seat + 1
            if x == left + 1:
                first = seat + 3 if self.bucket else seat + 2
            low = seat + 3 + (thick if x == 2 else x > 2)
            rim = seat + 2 + (x - thick) // 2
            for y in range(first, low + 1):
                roles[x, y] = 'seat_top' if y < rim else 'seat_rim' if y == rim else 'seat_face'

        if self.bucket:
            # The shell under the back, banded along the diagonal.
            bands = ('shell_fore', 'shell_fore', 'shell_shine', 'shell_mid', 'shell_aft')
            for y in range(seat + 1, seat + 5):
                for x in range(left + 2, right - (y == seat + 4)):
                    band = x + y - (left + seat + 3)
                    roles[x, y] = bands[band] if band < len(bands) else 'back'
            roles[left + 1, seat + 1] = roles[left + 1, seat + 2] = 'shell_line'
        else:
            # The cushion under the back, the spine and the line that closes the back.
            for y in range(seat + 2, seat + 5):
                for x in range(left + 2, right - 2):
                    roles[x, y] = 'seat_top' if x + y <= left + seat + 5 else 'seat_face_r'
            for x in range(left + 1, right - 2):
                roles[x, seat + 1] = 'back_line_under'
            for y in range(seat, seat + 4):
                roles[right - 2, y] = 'spine'
            for y in range(seat + 1, seat + 4):
                roles[right - 1, y] = 'spine_side'
            roles[right - 2, seat + 4] = 'seat_line_under'

        # The lines: the back's, then the seat's.
        for x in range(left, right):
            roles[x, top(x)] = 'back_line_top'
        for y in range(top(left) + 1, seat + 1):
            roles[left, y] = 'back_line_l'
        start = top(right - 1) + 1
        closed = seat + 3 if self.bucket else seat - 1
        for y in range(start, closed + 1):
            roles[right, y] = 'back_line_r'
        if not self.bucket:
            roles[right - 1, seat] = 'back_line_r'
            roles[right, seat + 2] = roles[right, seat + 3] = 'line'
        for p in ((right - 1, top(right - 1)), (right - 2, top(right - 2)), (right, start), (right, start + 1)):
            roles[p] = 'back_line_tip'
        for x in range(2, left):
            roles[x, seat] = 'seat_line_back'
        roles[1, seat + 1] = roles[0, seat + 2] = 'seat_line_back'
        roles[0, seat + 3] = roles[1, seat + 4] = roles[2, seat + 4 + thick] = roles[3, seat + 5] = 'line'
        roles[right - 1, seat + 4] = 'line'
        for x in range(4, right - 1):
            roles[x, seat + 5] = 'seat_line_under'
        return roles

@dataclass(frozen=True)
class Box:
    """
    A box that stands on the floor in 2:1 view, as wide as it is deep: Pocket Academy 3's
    museum pedestal, and the outline of its stools and small tables.

    A small piece is laid out a column off the tables' grid. The column at either side is on
    its own, a line `height` + 1 rows long; then come `steps` steps of two columns and the
    front corner's two, so the piece is 4 * steps + 4 columns wide. The top is a diamond with
    no line along its front edges: the faces start right under it.

    The light comes from the upper right. The face towards the lower right is the lit one, in
    the box's own colour under one darker row; the face towards the lower left is a step
    darker, under two rows that are darker still, and its last row is darker again; the front
    corner's two columns are a tone between the two faces. The box casts no shadow. The line
    under it is lighter than the line at its sides ('base_line').

    A `shiny` box is the gold statue's head: no darker rows under the top. The lit face is as
    bright as the top and starts with a paler row that marks the edge between them ('shine'),
    the darker face starts with a row of light ('glint') and the corner with a white speck.
    """
    steps: int = 2
    height: int = 8
    shiny: bool = False

    TONES: ClassVar = (
        ('glint', 'body', 1), ('shine', 'body', 1.08), ('speck', 'white', 1), ('top', 'top', 1), ('back', 'body', 0.45), ('line', 'body', 0.45), ('base_line', 'body', 0.62),
        ('face1_l', 'body', 0.66), ('face2_l', 'body', 0.73), ('face_low_l', 'body', 0.73), ('face_l', 'body', 0.77),
        ('face1_r', 'body', 0.83), ('face_r', 'body', 1), ('corner1', 'body', 0.77), ('corner', 'body', 0.83),
    )

    def layout(self) -> dict[Point, str]:
        k, h = self.steps, self.height
        last = 4 * k + 3
        roles: dict[Point, str] = {}
        for x in range(last + 1):
            out = min(x, last - x)             # columns from the nearer side
            if out == 0:
                for y in range(k + 1, k + h + 2):
                    roles[x, y] = 'line'
                continue
            step = (out - 1) // 2              # 0 beside the side column, `k` at the front corner
            back, front = k - step, k + 1 + step
            roles[x, back] = 'back'
            for y in range(back + 1, front + 1):
                roles[x, y] = 'top'
            side = 'c' if step == k else 'l' if x < last - x else 'r'
            for n, y in enumerate(range(front + 1, front + h + 1), 1):
                if side == 'c':
                    roles[x, y] = 'corner1' if n == 1 else 'corner2' if n == 2 else 'corner'
                elif side == 'r':
                    roles[x, y] = 'face1_r' if n == 1 else 'face_r'
                else:
                    roles[x, y] = 'face1_l' if n == 1 else 'face2_l' if n == 2 else 'face_low_l' if n == h else 'face_l'
                if self.shiny and n <= 2:
                    roles[x, y] = (('speck' if side == 'c' else 'shine' if side == 'r' else 'glint') if n == 1
                                   else 'corner' if side == 'c' else 'face_r' if side == 'r' else 'face_l')
            roles[x, front + h + 1] = 'base_line'
        return roles


@dataclass(frozen=True)
class Flat:
    """
    A thing that lies flat on a table, such as a sheet of paper: Pocket Academy 3 draws the two
    sheets on its student council's table with one stamp of sixteen pixels.

    It is a diamond in 2:1 with no line around it. A pixel `reach` or less from its middle,
    counting a row as one and a column as a half, is the thing itself. The ring of pixels just
    outside is the table's own colour a little darker, darker along the four slanted sides
    ('flat_edge') than at the two side tips ('flat_tip'); under the lower sides lies one more
    ring, fainter still ('flat_under'), its lower left pixel a tip's tone.
    """
    reach: float = 1.5

    TONES: ClassVar = (
        ('flat_edge', 'top', 0.92), ('flat_tip', 'top', 0.94), ('flat_under', 'top', 0.97), ('flat', 'sheet', 1),
    )

    def layout(self) -> dict[Point, str]:
        r = self.reach
        middle, row = 2 * r + 0.5, int(r - 0.5)   # the middle column (between two pixels) and the middle row
        roles: dict[Point, str] = {}
        for y in range(2 * row + 2):
            for x in range(int(2 * middle) + 1):
                far = abs(x - middle) / 2 + abs(y - row)
                if far <= r:
                    roles[x, y] = 'flat'
                elif far <= r + 0.25:
                    roles[x, y] = 'flat_tip' if y == row else 'flat_edge'
                elif far <= r + 0.75 and y > row:
                    roles[x, y] = 'flat_tip' if x < middle and y == row + 1 else 'flat_under'
        return roles


@dataclass(frozen=True)
class Books:
    """
    Books standing on a table, as on the student council's in Pocket Academy 3: the first shows
    its cover, towards the lower left, and its spine; of each further one a strip of cover
    shows beside it.

    A book is a thin slab on its edge. Its cover is three columns wide and `tall` rows high,
    sheared like every 2:1 edge, so its right column stands a row lower than its left; the
    spine is the one column right of it, in a darker tone of the cover. On top lies a sliver
    of white pages. One line runs round each book. The game takes a light brown for it, lighter
    than the table's own lines, not a dark tone of the cover.
    """
    count: int = 2
    tall: int = 4

    TONES: ClassVar = (
        ('book_line', 'top', 0.66), ('book_pages', 'sheet', 1), ('book_spine', 'cover', 0.72),
        ('book_cover2', 'cover2', 1), ('book_cover', 'cover', 1),
    )

    def layout(self) -> dict[Point, str]:
        t = self.tall
        roles: dict[Point, str] = {}
        roles[3, 0] = roles[4, 0] = roles[1, 1] = roles[2, 1] = roles[5, 1] = roles[6, 1] = 'book_line'
        for p in ((3, 1), (4, 1), (1, 2), (2, 2), (2, 3), (3, 3)):
            roles[p] = 'book_pages'
        roles[3, 2] = roles[4, 2] = 'book_line'
        for y in range(2, t + 3):
            roles[0, y] = 'book_line'
        for y in range(3, t + 3):
            roles[5, y] = 'book_line'
        roles[1, 3] = 'book_cover'
        for y in range(4, t + 3):
            roles[1, y] = roles[2, y] = roles[3, y] = 'book_cover'
        roles[3, t + 3] = 'book_cover'
        for y in range(3, t + 4):
            roles[4, y] = 'book_spine'
        roles[1, t + 3] = roles[2, t + 3] = roles[3, t + 4] = roles[4, t + 4] = 'book_line'
        for k in range(1, self.count):
            x = 3 + 2 * k
            roles[x, 1] = roles[x + 1, 1] = roles[x, t + 3] = roles[x + 1, t + 3] = 'book_line'
            roles[x, 2] = 'book_pages'
            for y in range(2, t + 3):
                roles[x + 1, y] = 'book_cover2'
                roles[x + 2, y] = 'book_line'
        return roles


def draw(layout: dict[Point, str], colours: dict[str, RGBA | str | None]) -> PixelCanvas:
    """A layout painted with a colour per role (None leaves a role's pixels empty)."""
    xs = [x for x, _ in layout]
    ys = [y for _, y in layout]
    canvas = PixelCanvas(max(xs) + 1, max(ys) + 1)
    for (x, y), role in layout.items():
        colour = colours.get(role)
        if colour is not None:
            canvas.px(x, y, colour)
    return canvas
