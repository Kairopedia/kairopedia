"""
The home page's island: a two-storey archive hall in its garden on a piece of ground, in Pocket Academy 3's idiom.

It replaces a picture drawn by formula (a tiled roof texture, white plaster, a bookcase standing
out on the kerb, a glass dome hidden behind the hall). What is drawn here was read off the game's
own outdoor pieces (docs/pixel-art-study.md 2.26), and it follows the rules in pieces.py:

  hall     The clock tower and the school building: a roof is two flat faces, the one to the lower
           left the roof's colour darkened, the one to the lower right lit, with a lighter band
           along its eave and a cream line as the eave's edge; no tiles. Walls are planks, dark
           red-brown to the lower left and light tan to the lower right, with a row of shade
           under the eave. A near-black line runs round the silhouette at the sides and on top
           and not along the foot, where the walls stand straight on the ground. The geometry is
           laid out on 2:1 lines; the door, the windows and the finial are placed on it.
  trees    The game's round tree and cherry tree: light to the upper left, dark to the lower
           right, a dark edge only there. Their crowns are placed by hand, not grown by formula.
  ground   The grass tile's four greens, the footpath's tans, the pond tile's blue inside the
           fountain basin's pale rim, the dirt tile's browns for the cut sides.
  garden   Things stand where they would: the door in the lit wall, the path from the door to
           the island's edge, the notice board beside the path and not on it, the pond in the
           front lawn, one tree behind the hall's side and one at its corner, each whole on the
           ground. Hedges were tried and dropped: green on the green lawn, they could not be seen.
"""

from __future__ import annotations

from .engine import PixelCanvas

W, H = 88, 78
CX, CY, R, THICK = 44, 52, 38, 6          # the island: columns CX-R..CX+R-1, its middle row CY

# ---- colours, all the game's ----
GRASS = ('7bda3c', '90e544', '5fc834', 'a7ef50')        # the grass tile: main, light, dark, lightest
EARTH_L, EARTH_R, EARTH_RIM, EARTH_LINE = ('8d5e4e', '72493e'), ('c4915d', 'b17543'), 'e1ba7e', '502f28'
PATH, PATH_LIT, PATH_LINE = 'e8c58a', 'f0cf8d', 'ceab67'  # the footpath
WATER, WATER_LIT, WATER_DEEP, RIM, RIM_DARK = '60a8eb', 'afe8fd', '5073c3', 'dce7e5', 'a9b1b0'   # the pond, the fountain's basin
INK = '1a120d'                                           # the outline of the game's buildings
# the clock tower's blues: its roof's lit face and the band along its eave; its darker blues for the shaded face,
# which is the roof's own colour darkened, as on the bell pavilion
ROOF_L, ROOF_L_LOW, ROOF_R, ROOF_BAND, ROOF_DASH = '395079', '2f4467', '58709b', '72a2d4', '1a2b48'
FASCIA_R, FASCIA_L = 'eed2ae', '92664a'
WALL_L, WALL_L_LINE, WALL_L_TOP = '72493e', '613d35', '502f28'                  # its walls, and the school's
WALL_R, WALL_R_LINE, WALL_R_TOP = 'e7b887', 'daab7a', 'cc9365'
AWNING, AWNING_LOW, DOOR_FRAME = 'dadada', 'aaa7a5', '92664a'
POST, POST_LIT = 'b17543', 'd49959'
GLASS_L, GLASS_L_LIT, GLASS_R, GLASS_R_LIT, FRAME = '344c5e', '587086', '9ab7cd', '72a2d4', '673617'
FINIAL, FINIAL_LIT = 'b49c59', 'eed2ae'


def uv(x: int, y: int) -> tuple[float, float]:
    """Floor coordinates of a pixel, in rows: u runs to the lower right, v to the lower left."""
    dx, dy = x - (CX - 0.5), y - CY
    return dx / 2 + dy, dy - dx / 2


def ground(c: PixelCanvas) -> set:
    top = set()
    for x in range(CX - R, CX + R):
        k = int(abs(x - (CX - 0.5)))
        half = (R - k + 1) // 2
        for y in range(CY - half, CY + half):
            n = (x * 7 + y * 13 + (x // 3) * 5 + (y // 2) * 11) % 29
            c.px(x, y, '#' + (GRASS[3] if n in (3, 17) else GRASS[2] if n in (5, 11, 23) else GRASS[1] if n in (1, 8, 14, 20, 26) else GRASS[0]))
            top.add((x, y))
        side = EARTH_L if x < CX else EARTH_R
        for dz in range(THICK):
            c.px(x, CY + half + dz, '#' + (side[0] if dz < 2 else side[1]))
        c.px(x, CY + half + THICK, '#' + EARTH_LINE)
    c.px(CX - R - 1, CY, '#' + EARTH_LINE); c.px(CX + R, CY, '#' + EARTH_LINE)
    for dz in range(1, THICK + 1):
        c.px(CX - R - 1, CY + dz, '#' + EARTH_LINE); c.px(CX + R, CY + dz, '#' + EARTH_LINE)
    return top


def path(c: PixelCanvas, top: set, v0: float, half: float, u0: float) -> None:
    for (x, y) in top:
        u, v = uv(x, y)
        if u > u0 and abs(v - v0) <= half:
            line = int(u - u0) % 6 == 5 or abs(v - v0) > half - 1
            c.px(x, y, '#' + (PATH_LINE if line else PATH_LIT if int(u + v) % 5 == 0 else PATH))


def pond(c: PixelCanvas, px: int, py: int, rx: int, ry: int) -> None:
    for x in range(px - rx - 1, px + rx + 2):
        for y in range(py - ry - 1, py + ry + 2):
            d = ((x - px) / (rx + 0.5)) ** 2 + ((y - py) / (ry + 0.5)) ** 2
            if d <= 1:
                inner = ((x - px) / (rx - 1.2)) ** 2 + ((y - py) / (ry - 0.7)) ** 2
                if inner <= 1:
                    # the water lies below the rim: the far bank's shadow on it, a glint out in the middle
                    above = ((x - px) / (rx - 1.2)) ** 2 + ((y - 1 - py) / (ry - 0.7)) ** 2 > 1
                    c.px(x, y, '#' + (WATER_DEEP if above else WATER_LIT if (x, y) in ((px - 2, py + 1), (px + 3, py)) else WATER))
                else:
                    c.px(x, y, '#' + (RIM if y <= py else RIM_DARK))


# ---- the hall: two storeys, a roof skirt between them and a pyramid roof on top ----
BX = 40                 # the hall's front corner stands between columns BX-1 and BX


def edge(x: int, front: int) -> int:
    """The row of a 2:1 line that falls to the front corner, at column x."""
    return front - ((BX - 1 - x) // 2 if x < BX else (x - BX) // 2)


def walls(c: PixelCanvas, half: int, foot: int, height: int, shade: int, windows) -> None:
    """Two plank walls meeting at the front corner; `shade` rows under the eave are a tone darker."""
    for x in range(BX - half, BX + half):
        left = x < BX
        k = (BX - 1 - x) if left else (x - BX)
        for y in range(edge(x, foot) - height, edge(x, foot) + 1):
            row = y - (edge(x, foot) - height)
            if k == 0:
                col = WALL_L_LINE if left else POST_LIT
            elif k == 1 and not left:
                col = POST
            elif left:
                col = WALL_L_TOP if row < shade else WALL_L_LINE if k % 3 == 1 else WALL_L
            else:
                col = WALL_R_TOP if row < shade else WALL_R_LINE if k % 3 == 1 else WALL_R
            c.px(x, y, '#' + col)
    for side, k0, k1, r0, r1, kind in windows:
        for k in range(k0, k1 + 1):
            x = BX - 1 - k if side == 'l' else BX + k
            for row in range(r0, r1 + 1):
                y = edge(x, foot) - height + row
                rim = k in (k0, k1) or row in (r0, r1)
                if kind == 'door':
                    col = AWNING if row == r0 else AWNING_LOW if row == r0 + 1 else FRAME if k in (k0, k1) else \
                        DOOR_FRAME if k == (k0 + k1) // 2 else GLASS_R_LIT if row == r0 + 2 else GLASS_R
                elif side == 'l':
                    col = GLASS_L_LIT if (k == k1 or row == r0) else GLASS_L
                else:
                    col = FRAME if rim and kind == 'framed' else GLASS_R_LIT if row == r0 else GLASS_R
                c.px(x, y, '#' + col)


def roof(c: PixelCanvas, eave_half: int, eave: int, top_half: int, top: int) -> None:
    """A hipped roof seen from the front corner: its left face dark, its right face lit. `top_half` 0 is a pyramid."""
    for x in range(BX - eave_half, BX + eave_half):
        left = x < BX
        k = (BX - 1 - x) if left else (x - BX)
        low = edge(x, eave)
        if k < top_half:
            high = edge(x, top)
        else:   # the hip, from the upper corner out to the eave's corner
            y0, y1 = top - top_half // 2, eave - (eave_half - 1) // 2
            high = round(y0 + (y1 - y0) * (k - top_half) / max(1, eave_half - 1 - top_half)) if top_half else \
                round(top + (y1 - top) * k / (eave_half - 1))
        for y in range(high, low + 1):
            if left:
                col = INK if y == low else ROOF_DASH if y == low - 1 else ROOF_L_LOW if y >= low - 3 else ROOF_L
            else:
                col = FASCIA_R if y == low else ROOF_BAND if y >= low - 2 - (k % 4 < 2) else ROOF_R
            c.px(x, y, '#' + col)


def outlined(c: PixelCanvas) -> None:
    """The game's buildings: a near-black line outside the silhouette, at the sides and on top, none along the foot."""
    cells = set(c.grid)
    for (x, y) in cells:
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1)):
            # a cell with the building right over it is under the stepped foot of a wall, which is not lined
            if (nx, ny) not in cells and (nx, ny - 1) not in cells:
                c.px(nx, ny, '#' + INK)


def hall() -> PixelCanvas:
    c = PixelCanvas(W, H)
    walls(c, 17, 57, 14, 4, [('l', 4, 6, 6, 9, ''), ('l', 10, 12, 6, 9, ''), ('r', 4, 10, 5, 14, 'door'), ('r', 13, 14, 6, 9, '')])
    roof(c, 21, 46, 12, 40)
    walls(c, 12, 40, 9, 4, [('l', 2, 4, 5, 7, ''), ('l', 7, 9, 5, 7, ''), ('r', 3, 5, 5, 7, ''), ('r', 8, 10, 5, 7, '')])
    roof(c, 16, 34, 0, 16)
    for y in range(13, 16):
        c.px(BX - 1, y, '#' + FINIAL); c.px(BX, y, '#' + FINIAL_LIT)
    outlined(c)
    return c


# ---- trees, placed by hand ----
TREE = {
    '.': None,
    'H': 'b5e96e', 'L': '8fec5f', 'l': '81e757', 'M': '51cd48', 'm': '48b151', 'd': '478a5e', 'D': '3e5c49', 'X': '3a4b3e',
    't': '854a19', 'T': 'ba7231', 'O': 'e0954c', 'k': '6c3a17',
}
ROUND_TREE = """
. . . . . . M l M d . . . . .
. . . . M l H L H M M d . . .
. . . l H L H l M H L M m X .
. . M H L l L H H M L l M m X
. m L l M d l L M H H M M m X
. M H L l M d l H L H l d m X
m L l L L M l L L l M L m d X
M l L l M d L l H l M m M D X
d M L M l L l M m d m M d m X
D m M d M l M m d M d m D X .
. D d m d M m d m D d D X . .
. . X D d m D d D X X X . . .
. . . . . . k t k . . . . . .
. . . . . . t O T . . . . . .
. . . . . t T O T t . . . . .
"""
CHERRY = {
    '.': None,
    'W': 'ffe8e9', 'P': 'ffe0e2', 'p': 'ffced3', 'q': 'fec5d0', 'r': 'e18c9e', 'R': 'bb6176', 'V': 'a34d77',
    'k': '612f20', 'b': '85482c', 'e': 'e1a075',
}
CHERRY_TREE = """
. . . . P P P . . . . . . . . . . . .
. . P W W P P p . . P P P P p . . . .
. P W W P P P P p P W W W P P p . . .
P W W P P p P P P W W P P P P p q . .
P W P P P P P W W W P P p P P p q . .
P P P p P P W W W W W P P P p q q r .
p P P P p W W P P P P W P p q q r r .
q p P p P W P P P p P P P q q r r . .
. q q p P P P p P P P p q q r R . . .
. . r q q p P P P p q q r r R . . . .
. . . R r r q q q q r r R V . . . . .
. . . . . . . k b k . . . . . . . . .
. . . . . . . b e b . . . . . . . . .
. . . . . . . b e b . . . . . . . . .
. . . . . . k b e b k . . . . . . . .
"""


# a notice board on two legs, its face to the lower right: the shop shelf's cream and goods, the door frame's browns
BOARD = {'.': None, 'F': '92664a', 'k': '673617', 'W': 'f0efe1', 'p': 'ff8cc4', 'y': 'fce95b', 'b': '51b3d8'}
NOTICE_BOARD = """
. . . . . . F F
. . . . F F W F
. . F F W W W F
F F W p W y W F
F W W W W W W F
F W y W b W F F
F W W W F F k .
F W F F . . k .
F F . . . . . .
. k . . . . . .
. k . . . . . .
"""


def stamp(c: PixelCanvas, rows: str, colours: dict, foot: tuple, at: tuple, spread: int = 4) -> None:
    """Put a hand-placed piece with its cell `foot` on the pixel `at`, the floor darkened under it first."""
    for dx in range(-spread, spread + 1):
        for dy in (0, 1):
            if abs(dx) + 2 * dy <= spread:
                c.blend_px(at[0] + dx, at[1] + dy, (0, 0, 0, 97 if abs(dx) < spread - 1 and dy == 0 else 51))
    for y, row in enumerate(rows.strip().splitlines()):
        for x, cell in enumerate(row.split()):
            if colours[cell]:
                c.px(at[0] - foot[0] + x, at[1] - foot[1] + y, '#' + colours[cell])


def build() -> PixelCanvas:
    """The island, 88 by 78."""
    c = PixelCanvas(W, H)
    top = ground(c)
    path(c, top, v0=-4.5, half=3.5, u0=3.0)
    pond(c, 40, 64, 7, 3)
    h = hall()
    # the floor darkened along the foot of the walls
    for x in range(BX - 17, BX + 17):
        y = edge(x, 57)
        if (x, y + 1) in top:
            c.blend_px(x, y + 1, (0, 0, 0, 97))
        if (x, y + 2) in top:
            c.blend_px(x, y + 2, (0, 0, 0, 51))
    c.stamp(h, 0, 0)
    stamp(c, NOTICE_BOARD, BOARD, (3, 9), (53, 64), spread=3)
    stamp(c, ROUND_TREE, TREE, (7, 14), (68, 48))
    stamp(c, CHERRY_TREE, CHERRY, (8, 14), (25, 58))
    return c
