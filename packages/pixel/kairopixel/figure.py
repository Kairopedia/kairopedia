"""
A figure, put together the way Kairosoft's games do it (docs/pixel-art-study.md, 2.12).

Their sprite files hold a figure as two sheets of cells, a head and a body, drawn around one
origin under the feet. A body cell is a whole pose: torso, arms, legs, shoes and the band on
the floor. An action is a table that names, beat by beat, which cell to draw and where. Only a
front and a back view are drawn; the other two directions are their mirror images.

  Cell    coloured pixels around an origin.
  Part    a cell as it is written in the source: rows of role letters with a palette.
  Figure  a head and an outfit. The outfit gives a body cell for a pose and a view, the head
          a cell for a view; the head rests on the body cell's 'neck' anchor.
  Tick    one beat of an action: the body cell to draw, where the head goes and which way it looks.
  CLIPS   the actions, as tuples of ticks.

Coordinates. The origin is the point a figure is placed by. x counts columns from the middle
of the band under a standing figure's feet, in every pose, so a stride does not move the
figure: a band 13 wide spans -6..6 and, mirrored by x -> -1 - x to face left, -7..5, where the
originals have it. y counts rows from the floor: a standing figure's lowest row is -1 and the
floor band ends on row 0, as the originals' bounds do. A figure that sits at a desk facing away
keeps a standing figure's origin: its head is where it would be standing, its feet hang, and
its lowest row, -1, closes its shoes. A head cell alone has its two mouth pixels at -1 and 0.
Cells face right (front view: to the lower right; back view: to the upper right) until a
figure is drawn.

parts.py draws heads and outfits; this module only puts cells together.
"""

from __future__ import annotations
from dataclasses import dataclass, field
from typing import Protocol

from .engine import PixelCanvas, parse_color

Point = tuple[int, int]
Colour = tuple[int, int, int, int]


@dataclass(frozen=True)
class Part:
    rows: tuple[str, ...]
    axis: int               # the column left of the centreline (under the left mouth pixel), in the rows as written
    colors: dict[str, str]  # role letter -> colour; '.' is transparent, 'o' the outline
    facing: str = 'right'   # facing of the rows as written
    seated_rows: int = 0    # tops only: rows that show above a desk
    sole: bool = False      # legs only: the last row is the first row of the band under the feet
    # legs with a sole only: the band is Pocket Academy 3's grey shadow in the style of
    # parts.SHADOWS named here, drawn where the standing sole row lies whatever the feet do;
    # the sole row only places it. '' keeps the sole row as the band's black row.
    shadow: str = ''
    waist: int = 0          # legs only: leading rows that lie over the top's last rows (a skirt's waist)
    hat: bool = False       # heads only: the crown is covered, so the survey compares it with hats
    face_only: str = ''     # heads only: roles worn on the face and not seen from behind (glasses)
    past_face: bool = False  # heads only: what hangs past the face (a far tail) is seen from behind too
    scalp: str = ''         # heads only: roles of bare scalp; from behind they stay what they are
    shaved: bool = False    # heads only: the back of the head is bare too: from behind the face becomes scalp, not hair
    rise: int = 0           # tops only: leading rows that lie beside the head (raised arms)
    # The materials that get in-between tones (shading.py): for each, its roles from dark to light
    # (light to dark for a material lit at its bottom).
    ramps: tuple[str, ...] = ()
    # tops only: the first and last column of the torso, as written (seen from behind, with the
    # far arm's seam). shading.py gives the first ramp, the top's cloth, no slope there (see its
    # module text).
    torso: tuple[int, int] | None = None
    # legs only: rows and axis of the walking and airborne cells, by the name POSES gives them. Those
    # seen from behind are 'stride back' and 'step back', written facing left, and so are the
    # legs of a figure at a desk, 'sit back', from the torso's last row (parts.SIT_HEM) down.
    gaits: dict[str, tuple[tuple[str, ...], int]] = field(default_factory=dict)


@dataclass(frozen=True)
class Cell:
    pixels: dict[Point, Colour]
    band: dict[Point, Colour] = field(default_factory=dict)   # the floor band's row under a standing cell
    anchors: dict[str, Point] = field(default_factory=dict)   # 'neck': where a head rests; 'ankle': the lowest leg row

    @classmethod
    def of(cls, rows: tuple[str, ...], axis: int, colors: dict[str, str], bottom: int = -1) -> Cell:
        """Rows of role letters in `colors`, the last row on row `bottom`, column `axis` at x = -1."""
        unknown = {ch for row in rows for ch in row} - colors.keys() - {'.'}
        if unknown:
            raise ValueError(f'no colour for roles {sorted(unknown)}')
        top = bottom - len(rows) + 1
        return cls({
            (x - axis - 1, top + y): parse_color(colors[ch])
            for y, row in enumerate(rows) for x, ch in enumerate(row) if ch != '.'
        })

    def moved(self, dx: int, dy: int) -> Cell:
        def shift(points: dict) -> dict:
            return {(x + dx, y + dy): value for (x, y), value in points.items()}
        return Cell(shift(self.pixels), shift(self.band), {name: (x + dx, y + dy) for name, (x, y) in self.anchors.items()})

    def mirrored(self) -> Cell:
        def flip(points: dict) -> dict:
            return {(-1 - x, y): value for (x, y), value in points.items()}
        return Cell(flip(self.pixels), flip(self.band), {name: (-x, y) for name, (x, y) in self.anchors.items()})

    def over(self, under: Cell) -> Cell:
        """This cell drawn over `under`, whose band and anchors remain."""
        return Cell(under.pixels | self.pixels, under.band, under.anchors)

    def breathing(self) -> Cell:
        """
        The in-breath of a standing cell, as the originals draw it: the cell is cut above the
        shoes and the upper piece is set a row lower, over the lowest leg row; the shoes and
        the band stay. A cell without an 'ankle' is returned as it is.
        """
        if 'ankle' not in self.anchors:
            return self
        ankle = self.anchors['ankle'][1]
        pixels = {(x, y): colour for (x, y), colour in self.pixels.items() if y > ankle}
        pixels |= {(x, y + 1): colour for (x, y), colour in self.pixels.items() if y < ankle}
        anchors = {name: (x, y + 1 if y < ankle else y) for name, (x, y) in self.anchors.items()}
        return Cell(pixels, self.band, anchors)


class HeadSheet(Protocol):
    def cell(self, view: str = 'front') -> Cell: ...


class BodySheet(Protocol):
    def cell(self, pose: str = 'stand', view: str = 'front', seated: bool = False) -> Cell: ...


@dataclass(frozen=True)
class Tick:
    pose: str = 'stand'         # the body cell: a pose of the outfit
    seated: bool = False
    head_at: Point = (0, 0)     # the head, from where it rests on the neck (x towards the facing side)
    breathe: bool = False       # draw the body cell's in-breath (see Cell.breathing)
    # The head looks the other way: its cell, where it rests, is mirrored about the origin
    # (x -> -1 - x) and the body cell is not. The originals turn a head this way and no other.
    glance: bool = False


# The actions. Read off the clips of Pocket Academy 3 (study/kairo_assets.py):
#   stand  two beats; on the second the head and the body above the shoes sink a row.
#   walk   four beats: stand, stride, stand, step. The two walking cells are poses of their
#          own (parts.POSES); both are a row shorter in the torso than the standing cell, so
#          the head sinks a row with the shoulders.
#   run    four beats: stand, leap, stand, split. The two airborne cells are drawn four rows
#          off the floor, over the standing band; the head, on the shorter torso, is three
#          rows higher than standing. The originals draw the run from the front only.
#   sit    at a desk, seen from behind: Pocket Academy 3's one cell for it (sit_l), the near
#          arm on the desk and the legs hanging. Seen from the front, what shows above a desk.
#   type   the sitting cell with the head nodding a row. The originals' reading clip
#          (study_l) moves the head the same way.
#   look   two beats, the head turned the other way and back; the body stands still. The
#          originals look around so (kyoro_d, kyoro_l), and on the floor (sit_kyoro), but
#          never at a desk.
#   sit-look  the same at a desk: not in the originals. Seen from behind, the face goes from
#          the shoulder at the desk to the other one.
# A clip with one beat is a pose held still.
CLIPS: dict[str, tuple[Tick, ...]] = {
    'stand': (Tick(), Tick(breathe=True)),
    'walk': (Tick(), Tick('stride'), Tick(), Tick('step')),
    'run': (Tick(), Tick('leap'), Tick(), Tick('split')),
    'wave': (Tick('wave'), Tick('wave', breathe=True)),
    'cheer': (Tick('cheer'), Tick('cheer', breathe=True)),
    'sit': (Tick(seated=True),),
    'type': (Tick(seated=True), Tick(seated=True, head_at=(0, 1))),
    'look': (Tick(glance=True), Tick()),
    'sit-look': (Tick(seated=True, glance=True), Tick(seated=True)),
}


@dataclass(frozen=True)
class Figure:
    head: HeadSheet
    outfit: BodySheet

    def cell(self, tick: Tick = Tick(), view: str = 'front', facing: str = 'right') -> Cell:
        """
        One beat of the figure as a single cell. `facing` is 'right' or 'left'; in a back view
        that is towards the upper right or the upper left. The body cell is drawn first: a
        raised arm lies beside the head, which is drawn over it.
        """
        if facing not in ('left', 'right'):
            raise ValueError(f'facing must be "left" or "right", got {facing!r}')
        body = self.outfit.cell(tick.pose, view, tick.seated)
        if tick.breathe:
            body = body.breathing()
        neck_x, neck_y = body.anchors['neck']
        head = self.head.cell(view).moved(neck_x + tick.head_at[0], neck_y + tick.head_at[1])
        whole = (head.mirrored() if tick.glance else head).over(body)
        return whole.mirrored() if facing == 'left' else whole

    def draw(
        self, tick: Tick = Tick(), view: str = 'front', facing: str = 'right', band: bool = True,
    ) -> tuple[PixelCanvas, Point]:
        """One beat on a canvas of its own, and the pixel of the origin on it."""
        return _canvas([self.cell(tick, view, facing)], band)[0]

    def frames(
        self, clip: str | tuple[Tick, ...], view: str = 'front', facing: str = 'right', band: bool = True,
    ) -> list[tuple[PixelCanvas, Point]]:
        """Every beat of a clip on canvases of one size, the origin at the same pixel on each."""
        ticks = CLIPS[clip] if isinstance(clip, str) else clip
        return _canvas([self.cell(tick, view, facing) for tick in ticks], band)


def _canvas(cells: list[Cell], band: bool) -> list[tuple[PixelCanvas, Point]]:
    drawn = [cell.pixels | (cell.band if band else {}) for cell in cells]
    xs = [x for pixels in drawn for x, _ in pixels]
    ys = [y for pixels in drawn for _, y in pixels]
    left, top = min(xs) - 1, min(ys) - 1
    out = []
    for pixels in drawn:
        canvas = PixelCanvas(max(xs) - left + 2, max(ys) - top + 2)
        for (x, y), colour in pixels.items():
            canvas.px(x - left, y - top, colour)
        out.append((canvas, (-left, -top)))
    return out
