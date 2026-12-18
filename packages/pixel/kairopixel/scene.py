"""
IsoScene: tile-addressed 2:1 isometric scene composer on top of engine.py.

Replaces hand-tuned per-object (ox, oy) pixel offsets with floor coordinates:
  - `u` runs down-right, `v` runs down-left, both in tiles; one tile edge is (16, 8) px.
  - Props are sprites with a floor anchor; the scene places the anchor on (u, v), paints all
    floor shadows first (clipped to the slab), then paints bodies back to front.

The 32x16 px tile is this toolkit's choice; the nearest measured module is the Cafe Master
Story wall, whose pilasters repeat every (30, 15) px. Floor palettes and patterns are measured
on 1x native grids (see docs/pixel-art-study.md): Cafe Master Story planks and pavement, Game
Dev Story office floor.
"""

from __future__ import annotations
from collections.abc import Callable
from dataclasses import dataclass

from .character import figure
from .figure import Tick
from . import pieces
from .engine import (
    PixelCanvas,
    draw_kairo_lush_tree_v2,
    draw_kairo_vending_v2,
    parse_color,
)
from .props import CHAIR_SEAT, TABLE_HEIGHT, Assembly, add_work_table, keyboard, monitor, swivel_chair

TILE_W = 32
TILE_H = 16
# One engine iso unit is a (2, 1) px step, so a tile edge is 8 units long.
UNITS_PER_TILE = TILE_H // 2


def _hash(a: int, b: int) -> int:
    """Small deterministic integer hash for texture variation (no random state)."""
    n = (a * 73856093) ^ (b * 19349663)
    n = (n ^ (n >> 13)) * 1274126177
    return (n ^ (n >> 16)) & 0xFFFF


@dataclass(frozen=True)
class FloorMaterial:
    """A floor slab look: `top(tu, tv, x, y)` gets texel indices along u and v plus the pixel."""
    top: Callable[[int, int, int, int], str]
    side_left: tuple[str, str]   # (upper lip row, body) of the shaded front-left face
    side_right: tuple[str, str]  # (upper lip row, body) of the lit front-right face
    rim: str                     # 1px highlight along the two front top edges
    outline: str                 # material-tinted structural line, never pure black


def _wood_top(tu: int, tv: int, x: int, y: int) -> str:
    # Cafe Master Story planks: flat #d89048 with short low-contrast streaks running along
    # the v axis (one 2:1 pixel row each, about 8 px long), lighter ones slightly more common.
    seg = (tv + _hash(tu, 7) % 4) // 4
    r = _hash(tu, seg) % 100
    if r < 20:
        return '#e09850'
    if r < 34:
        return '#c88040'
    return '#d89048'


def _office_top(tu: int, tv: int, x: int, y: int) -> str:
    # Game Dev Story office floor: flat #845537 with faint 5x3 px flecks on a staggered
    # lattice (14 px apart in a row, rows 5 px apart and shifted by 7 px).
    row, in_row = divmod(y, 5)
    if in_row < 3 and (x - row * 7) % 14 < 5:
        return '#87613d'
    return '#845537'


def _stone_top(tu: int, tv: int, x: int, y: int) -> str:
    # Cafe Master Story pavement: pale grey-green one-texel diamond checker, very low contrast.
    return '#b7b3a4' if (tu + tv) % 2 == 0 else '#abb0a5'


FLOORS: dict[str, FloorMaterial] = {
    'wood': FloorMaterial(_wood_top, ('#b06c34', '#96582a'), ('#c27c3e', '#a8662f'), '#eeb06a', '#5a3216'),
    'office': FloorMaterial(_office_top, ('#6b4229', '#573420'), ('#7a4d31', '#653c25'), '#a17347', '#33200f'),
    'stone': FloorMaterial(_stone_top, ('#8b8f86', '#74786f'), ('#9da197', '#868a80'), '#d5d4c6', '#4a4d48'),
}


@dataclass(frozen=True)
class Prop:
    """A sprite plus the sprite pixel that stands on the floor point passed to `IsoScene.place`."""
    sprite: PixelCanvas
    anchor: tuple[int, int]


@dataclass(frozen=True)
class _Placement:
    prop: Prop
    u: float
    v: float
    depth_bias: float


class IsoScene:
    def __init__(self, width: int, height: int, cols: int, rows: int, floor: str = 'wood', thickness: int = 3):
        """
        A `cols` x `rows` tile floor slab (cols along u, rows along v), centred horizontally and
        resting on the bottom edge of a `width` x `height` canvas.
        """
        self.w, self.h = width, height
        self.cols, self.rows = cols, rows
        self.floor = FLOORS[floor]
        self.thickness = thickness
        hw, hh = TILE_W // 2, TILE_H // 2
        left_extent, right_extent = rows * hw, cols * hw
        # Top vertex (floor point u=0, v=0). The slab spans [-left_extent, right_extent] in x.
        self.ox = (width - (left_extent + right_extent)) // 2 + left_extent
        self.oy = height - 2 - thickness - (cols + rows) * hh
        self._placements: list[_Placement] = []

    def to_px(self, u: float, v: float) -> tuple[int, int]:
        """Floor point to canvas pixel. u and v must be multiples of 1/8 tile to stay on-grid."""
        x = (u - v) * (TILE_W // 2)
        y = (u + v) * (TILE_H // 2)
        if x != int(x) or y != int(y):
            raise ValueError(f'floor point ({u}, {v}) is off the pixel grid; use multiples of 1/8')
        return self.ox + int(x), self.oy + int(y)

    def place(self, prop: Prop, u: float, v: float, depth_bias: float = 0.0) -> None:
        """Stand `prop` on floor point (u, v). `depth_bias` (tiles) nudges the paint order."""
        self.to_px(u, v)
        self._placements.append(_Placement(prop, u, v, depth_bias))

    def _draw_floor(self, c: PixelCanvas) -> set[tuple[int, int]]:
        m = self.floor
        a, b = self.rows * UNITS_PER_TILE, self.cols * UNITS_PER_TILE
        top_mask: set[tuple[int, int]] = set()

        def top_fn(eu: int, ev: int, x: int, y: int) -> str:
            # engine.iso_top_plane indexes texels as (down-left, down-right) = (v, u).
            top_mask.add((x, y))
            return m.top(ev, eu, x, y)

        def side(colors: tuple[str, str]) -> Callable[[int, int, int, int], str]:
            return lambda _i, dz, _w, _h: colors[0] if dz == 0 else colors[1]

        c.iso_box(
            self.ox, self.oy, a=a, b=b, z_h=self.thickness,
            top_fn=top_fn, left_fn=side(m.side_left), right_fn=side(m.side_right),
            top_bevel_l=m.rim, top_bevel_r=m.rim,
        )
        slab = set(c.grid)
        # iso_box paints the side faces and rim over the lowest rows of the top plane.
        side_colors = {parse_color(col) for col in (*m.side_left, *m.side_right)}
        walls = {p for p in slab if c.grid[p] in side_colors}
        top_mask -= walls | {p for p in slab if c.grid[p] == parse_color(m.rim)}
        # Structural line only where the slab's cut faces meet the air (sides and underside).
        # The two back edges of the top stay open, as floors do where they run under a wall.
        for (x, y) in walls:
            for nx, ny in ((x - 1, y), (x + 1, y), (x, y + 1)):
                if (nx, ny) not in slab:
                    c.px(nx, ny, m.outline)
        return top_mask

    def render(self) -> PixelCanvas:
        c = PixelCanvas(self.w, self.h)
        top_mask = self._draw_floor(c)
        order = sorted(self._placements, key=lambda p: (p.u + p.v + p.depth_bias, p.u))
        offsets = []
        for p in order:
            px, py = self.to_px(p.u, p.v)
            offsets.append((px - p.prop.anchor[0], py - p.prop.anchor[1]))
        # Pass 1: translucent floor shadows, clipped to the slab top so none hang in the air.
        for p, (dx, dy) in zip(order, offsets):
            for (x, y), col in p.prop.sprite.grid.items():
                if col[3] < 255 and (x + dx, y + dy) in top_mask:
                    c.blend_px(x + dx, y + dy, col)
        # Pass 2: opaque bodies, back to front.
        for p, (dx, dy) in zip(order, offsets):
            for (x, y), col in p.prop.sprite.grid.items():
                if col[3] == 255:
                    c.px(x + dx, y + dy, col)
        return c



# ---- Prop factories: wrap the 1:1 verified engine primitives with their floor anchors ----

def _box_floor_center(ox: int, oy: int, a: int, b: int, z_h: int) -> tuple[int, int]:
    """Centre of the ground footprint of an engine iso_box whose top vertex is (ox, oy)."""
    return ox + (b - a), oy + (a + b) // 2 + z_h


# Under a solid piece Pocket Academy 3 darkens the floor for a row along the piece's lower edge, to 0.62 of
# its colour under both of its potted plants, and to 0.8 at the two ends and in a second row below.
CONTACT, CONTACT_SOFT = (0, 0, 0, 97), (0, 0, 0, 51)


def standing(piece: pieces.Piece, anchor: tuple[int, int], rise: int = 2) -> Prop:
    """
    A prop of a hand-placed piece (pieces.py) with that contact shadow under it. `anchor` is the
    cell of the piece that stands on the floor point; `rise` is how many rows the piece's lower
    edge climbs from its lowest cell to where the shadow ends (2 for a round foot, more for the
    V under a box).
    """
    w, h = max(x for x, _ in piece) + 1, max(y for _, y in piece) + 1
    c = PixelCanvas(w + 2, h + 2)
    for (x, y), col in piece.items():
        c.px(x + 1, y, col)
    low = {x: max(y for q, y in piece if q == x) for x in range(w)}
    under = [x for x in range(w) if low[x] >= h - 1 - rise]
    for x in under:
        ends = x in (under[0], under[-1])
        c.blend_px(x + 1, low[x] + 1, CONTACT_SOFT if ends else CONTACT)
        if not ends:
            c.blend_px(x + 1, low[x] + 2, CONTACT_SOFT)
    return Prop(c, (anchor[0] + 1, anchor[1]))


def prop_vending(scheme: str = 'cobalt') -> Prop:
    c = PixelCanvas(40, 48)
    draw_kairo_vending_v2(c, ox=14, oy=2, scheme=scheme)
    ax, ay = _box_floor_center(14, 2, a=3, b=6, z_h=22)
    # The engine's soft diamond of shadow off to one side is dropped for the contact shadow every piece gets.
    body = {q: col for q, col in c.grid.items() if col[3] == 255}
    x0, y0 = min(x for x, _ in body), min(y for _, y in body)
    return standing({(x - x0, y - y0): col for (x, y), col in body.items()}, (ax - x0, ay - y0), rise=6)


def prop_gachapon() -> Prop:
    return standing(pieces.capsule_machine(), (6, 24))


def prop_potted_plant() -> Prop:
    return standing(pieces.potted_plant(), (6, 14))


def prop_slanted_rack() -> Prop:
    return standing(pieces.magazine_rack(), (13, 19), rise=8)


def prop_lush_tree(radius_x: int = 12, radius_y: int = 14) -> Prop:
    c = PixelCanvas(radius_x * 2 + 12, radius_y * 2 + 20)
    cx, cy = radius_x + 6, radius_y * 2 + 14
    draw_kairo_lush_tree_v2(c, cx, cy, radius_x=radius_x, radius_y=radius_y)
    return Prop(c, (cx, cy))


def prop_character(
    head: str, body: str, legs: str, *, facing: str = 'right', pose: str = 'stand', view: str = 'front', **figure_kwargs,
) -> Prop:
    """
    A standing figure (character.figure), placed by its origin: the anchor is the middle pixel
    of the first row of the band under its feet, in every pose.
    """
    sprite, (x, y) = figure(head, body, legs, **figure_kwargs).draw(Tick(pose), view, facing)
    return Prop(sprite, (x - (facing == 'left'), y - 1))


# Where a figure at a desk (parts.Outfit, seated, back) rests on a seat: the pixel a column
# behind its origin on the row over its lap sits on the seat's top, a step in front of the
# seat's middle. Its lap then lies on the seat's front edge and its shoes hang in front of the
# seat, clear of the chair's base, as Pocket Academy 3's students sit at their desks.
SEAT_X, SEAT_ROW = 1, -5


def prop_workstation(head: str, body: str, tick: Tick = Tick(seated=True), **character_kwargs) -> Prop:
    """
    A workstation, put together in space (see props.Assembly) the way Game Dev Story seats its
    workers: a table that runs along v; on it a monitor whose screen faces +u and, in front of
    the screen, a keyboard; at the table's +u side a swivel chair that faces the screen. The
    writer on it therefore looks to the upper left and is seen from behind, sitting as Pocket
    Academy 3's figures sit at a desk: the near arm on the table's edge, the legs hanging from
    the seat, the chair's back over their camera-side edge. `tick` is the writer's beat, a seated
    one of CLIPS 'sit', 'type' or 'sit-look'. The anchor is the table's floor centre.
    """
    table_u, table_v = 7, 13
    row = 5                    # the v of the seat's back corner; monitor and keyboard are centred on the seat
    seat_u = table_u + 1       # the seat stands just clear of the table
    asm = Assembly()
    add_work_table(asm, 0, 0, table_u, table_v)
    asm.block(monitor(), 5, 1, row - 1, TABLE_HEIGHT + 10)
    asm.block(keyboard(), 5, 4, row - 1, TABLE_HEIGHT + 2)

    def writer() -> None:
        sitter = figure(head, body, 'chinos-sneakers', **character_kwargs)
        sprite, (x, y) = sitter.draw(tick, 'back', 'left')
        asm.sprite(sprite, seat_u + 1, row + 1, CHAIR_SEAT, (x + SEAT_X, y + SEAT_ROW))

    swivel_chair(asm, seat_u, row, '-u', sitter=writer)
    sprite, anchor = asm.render(origin=(table_u / 2, table_v / 2, 0))
    return Prop(sprite, anchor)
