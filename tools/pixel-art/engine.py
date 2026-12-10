"""
Kairopedia Kairosoft-Style Pixel Art Engine v2 (Structural Architecture).

Rebuilt from exact 1x native pixel-grid measurements across 11 Kairosoft games
(427x240 native grids from Cafe Master Story, Forest Camp Story, Burger Bistro Story,
Game Dev Story, Hot Springs Story 2):

Core Structural Laws:
  1. Exact 2:1 isometric linework & watertight planes WITH deliberate 1px hue-shifted
     internal structural creases (table overhangs, drawer dividers, roof eaves, sloped
     shelves) — NEVER blind global sel_out_object() over thin legs or open frames.
  2. Outline hierarchy:
       - Characters: crisp dark warm-espresso (#241612) so they pop off floors/furniture.
       - Furniture & buildings: softer material-tinted structural lines (#453022 wood,
         #122059 cobalt metal, #2b2e38 office steel).
       - Glass domes & sakura/tree foliage: soft steel-blue rim or dark-leaf rim (no black).
  3. True Kairosoft Chibi Character Skeleton (~13w x 23h native core):
       - Plump rounded dome head (~12w x 13h, >52% of total height!)
       - Wide 8px inner face with warm cream-peach skin (#ffdca6), subtle soft rose-peach
         outer cheek blush (#f5a08c), and ONLY 1 row of soft ivory nose highlight (#fff8dc).
       - Compact 1x3 (or 1x2) soft-lashed eyes, 1px clean cheek row, coral smile (#f54e54),
         rounded tapered chin & narrow 4px neck.
       - Compact chubby 3/4 torso (~12w x 6h!) with rounded shoulders, curved outward arms,
         plump 2x2 near hand & tucked far arm, plus compact 2px pants + 2px shoes + 2px shadow!
  4. True isometric 3D furniture geometry:
       - Open-knee long executive desks (long b >= 2*a) with overhanging top lip & pedestals.
       - True 3D tufted executive swivel chairs (wide angled cushioned backrest, tufts,
         armrests, and floor base) — never flat side-bars!
       - Dark-interior sloped-shelf vending machines & 3-tier stair-stepped magazine racks.
"""

from __future__ import annotations
from PIL import Image

RGBA = tuple[int, int, int, int]


def parse_color(color: str | tuple[int, ...] | None) -> RGBA | None:
    if color is None:
        return None
    if isinstance(color, tuple):
        if len(color) == 4:
            return (int(color[0]), int(color[1]), int(color[2]), int(color[3]))
        return (int(color[0]), int(color[1]), int(color[2]), 255)
    c = color.lstrip('#')
    if len(c) == 6:
        return (int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16), 255)
    return (int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16), int(c[6:8], 16))


class PixelCanvas:
    def __init__(self, w: int, h: int):
        self.w = w
        self.h = h
        self.grid: dict[tuple[int, int], RGBA] = {}

    def px(self, x: int, y: int, color: str | tuple[int, ...] | None) -> None:
        ix, iy = int(x), int(y)
        if 0 <= ix < self.w and 0 <= iy < self.h:
            parsed = parse_color(color)
            if parsed is None:
                self.grid.pop((ix, iy), None)
            else:
                self.grid[(ix, iy)] = parsed

    def get(self, x: int, y: int) -> RGBA | None:
        return self.grid.get((int(x), int(y)))

    def blend_px(self, x: int, y: int, color: str | tuple[int, ...]) -> None:
        ix, iy = int(x), int(y)
        if not (0 <= ix < self.w and 0 <= iy < self.h):
            return
        parsed = parse_color(color)
        if parsed is None:
            return
        sr, sg, sb, sa = parsed
        if (ix, iy) not in self.grid:
            self.grid[(ix, iy)] = (sr, sg, sb, sa)
            return
        dr, dg, db, da = self.grid[(ix, iy)]
        a = sa / 255.0
        self.grid[(ix, iy)] = (
            int(sr * a + dr * (1 - a)),
            int(sg * a + dg * (1 - a)),
            int(sb * a + db * (1 - a)),
            min(255, int(sa + da * (1 - a))),
        )

    def hline(self, x1: int, x2: int, y: int, color: str | tuple[int, ...], blend: bool = False) -> None:
        lo, hi = (x1, x2) if x1 <= x2 else (x2, x1)
        for x in range(lo, hi + 1):
            (self.blend_px if blend else self.px)(x, y, color)

    def vline(self, x: int, y1: int, y2: int, color: str | tuple[int, ...], blend: bool = False) -> None:
        lo, hi = (y1, y2) if y1 <= y2 else (y2, y1)
        for y in range(lo, hi + 1):
            (self.blend_px if blend else self.px)(x, y, color)

    def line(self, x0: int, y0: int, x1: int, y1: int, color: str | tuple[int, ...], blend: bool = False) -> None:
        """Crisp integer Bresenham line."""
        dx = abs(x1 - x0)
        dy = -abs(y1 - y0)
        sx = 1 if x0 < x1 else -1
        sy = 1 if y0 < y1 else -1
        err = dx + dy
        x, y = x0, y0
        fn = self.blend_px if blend else self.px
        while True:
            fn(x, y, color)
            if x == x1 and y == y1:
                break
            e2 = 2 * err
            if e2 >= dy:
                err += dy
                x += sx
            if e2 <= dx:
                err += dx
                y += sy

    def iso_seg_dr(self, x0: int, y0: int, steps: int, color: str | tuple[int, ...], blend: bool = False) -> None:
        """Exact 2:1 pixel-art diagonal stepping DOWN-RIGHT (2px right, 1px down per step)."""
        fn = self.blend_px if blend else self.px
        for s in range(steps):
            fn(x0 + 2 * s, y0 + s, color)
            fn(x0 + 2 * s + 1, y0 + s, color)

    def iso_seg_dl(self, x0: int, y0: int, steps: int, color: str | tuple[int, ...], blend: bool = False) -> None:
        """Exact 2:1 pixel-art diagonal stepping DOWN-LEFT (2px left, 1px down per step)."""
        fn = self.blend_px if blend else self.px
        for s in range(steps):
            fn(x0 - 2 * s, y0 + s, color)
            fn(x0 - 2 * s - 1, y0 + s, color)

    def iso_diamond(self, cx: int, cy: int, rx: int, ry: int, fill_fn, blend: bool = False) -> None:
        """Exact 2:1 isometric diamond centered at (cx, cy)."""
        fn = self.blend_px if blend else self.px
        for y in range(cy - ry, cy + ry + 1):
            dy = abs(y - cy)
            hw = rx - dy * 2
            if hw < 0:
                continue
            for x in range(cx - hw, cx + hw + 1):
                c = fill_fn(x, y, x - cx, y - cy) if callable(fill_fn) else fill_fn
                if c is not None:
                    fn(x, y, c)

    def iso_top_plane(self, ox: int, oy: int, a: int, b: int, top_fn) -> None:
        """
        Watertight 2:1 isometric top plane:
          Top vertex:   (ox, oy)
          Left vertex:  (ox - 2*a, oy + a)
          Right vertex: (ox + 2*b, oy + b)
          Front vertex: (ox + 2*(b - a), oy + a + b)
        """
        for y in range(oy, oy + a + b + 1):
            for x in range(ox - 2 * a, ox + 2 * b + 1):
                u4 = (ox - x) + 2 * (y - oy)
                v4 = (x - ox) + 2 * (y - oy)
                if 0 <= u4 < 4 * a and 0 <= v4 < 4 * b:
                    c = top_fn(u4 // 4, v4 // 4, x, y) if callable(top_fn) else top_fn
                    if c is not None:
                        self.px(x, y, c)

    def iso_wall_left(self, x_start: int, y_start: int, b: int, z_h: int, wall_fn) -> None:
        """Watertight Front-Left wall stepping DOWN-RIGHT from (x_start, y_start) for b 2:1 steps."""
        for dv in range(b):
            bx = x_start + 2 * dv
            by = y_start + dv
            for dz in range(z_h):
                for sub in (0, 1):
                    c = wall_fn(dv * 2 + sub, dz, b * 2, z_h) if callable(wall_fn) else wall_fn
                    if c is not None:
                        self.px(bx + sub, by + dz, c)

    def iso_wall_right(self, x_start: int, y_start: int, a: int, z_h: int, wall_fn) -> None:
        """Watertight Front-Right wall stepping UP-RIGHT from (x_start, y_start) for a 2:1 steps."""
        for du in range(a):
            bx = x_start + 2 * du
            by = y_start - du
            for dz in range(z_h):
                for sub in (0, 1):
                    c = wall_fn(du * 2 + sub, dz, a * 2, z_h) if callable(wall_fn) else wall_fn
                    if c is not None:
                        self.px(bx + sub, by + dz, c)

    def iso_box(
        self,
        ox: int,
        oy: int,
        a: int,
        b: int,
        z_h: int,
        top_fn,
        left_fn,
        right_fn,
        ridge_col: str | None = None,
        top_bevel_l: str | None = None,
        top_bevel_r: str | None = None,
        outline_col: str | None = None,
    ) -> None:
        """Watertight 2:1 prism with OPTIONAL crisp 1px outer structural border (never blobs interiors!)."""
        self.iso_top_plane(ox, oy, a, b, top_fn)
        lx, ly = ox - 2 * a, oy + a
        fx, fy = ox + 2 * (b - a), oy + a + b
        self.iso_wall_left(lx, ly, b, z_h, left_fn)
        self.iso_wall_right(fx, fy - 1, a, z_h, right_fn)

        if top_bevel_l:
            self.iso_seg_dr(lx, ly - 1, b, top_bevel_l)
        if top_bevel_r:
            for du in range(a):
                self.px(fx + 2 * du, fy - 2 - du, top_bevel_r)
                self.px(fx + 2 * du + 1, fy - 2 - du, top_bevel_r)
        if ridge_col:
            self.vline(fx - 1, fy - 1, fy + z_h - 2, ridge_col)
        if outline_col:
            # Explicit crisp 1px outer perimeter ONLY along the 6 visible silhouette edges!
            self.iso_seg_dl(ox - 1, oy - 1, a, outline_col)
            self.iso_seg_dr(ox, oy - 1, b, outline_col)
            self.vline(lx - 1, ly, ly + z_h - 1, outline_col)
            self.vline(ox + 2 * b, oy + b, oy + b + z_h - 1, outline_col)
            self.iso_seg_dr(lx, ly + z_h, b, outline_col)
            for du in range(a):
                self.px(fx + 2 * du, fy + z_h - 1 - du, outline_col)
                self.px(fx + 2 * du + 1, fy + z_h - 1 - du, outline_col)

    def sel_out_object(
        self,
        mask_pixels: set[tuple[int, int]],
        factor: float = 0.36,
        min_rgb: tuple[int, int, int] = (26, 22, 24),
        skip_pixels: set[tuple[int, int]] | None = None,
    ) -> None:
        """Apply Kairosoft 1px selective colored silhouette outline (for large solid buildings/books)."""
        out: dict[tuple[int, int], RGBA] = {}
        skip = skip_pixels or set()
        for (x, y) in mask_pixels:
            col = self.grid.get((x, y))
            if not col or col[3] < 220:
                continue
            r, g, b, _ = col
            for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                if (nx, ny) not in mask_pixels and (nx, ny) not in skip and 0 <= nx < self.w and 0 <= ny < self.h:
                    nr = max(min_rgb[0], int(r * factor))
                    ng = max(min_rgb[1], int(g * factor * 0.94))
                    nb = max(min_rgb[2], int(b * factor * 0.92))
                    if (nx, ny) not in out or (nr + ng + nb) < sum(out[(nx, ny)][:3]):
                        out[(nx, ny)] = (nr, ng, nb, 255)
        for p, c in out.items():
            self.grid[p] = c

    def outline_silhouette(self, mask: set[tuple[int, int]], color: str | RGBA) -> None:
        """Clean 1px solid hue-shifted silhouette outline around ONLY the exterior of `mask`."""
        col = parse_color(color)
        if col is None:
            return
        border: list[tuple[int, int]] = []
        for (x, y) in mask:
            c = self.grid.get((x, y))
            if not c or c[3] < 220:
                continue
            for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                if (nx, ny) not in mask and 0 <= nx < self.w and 0 <= ny < self.h:
                    border.append((nx, ny))
        for p in border:
            self.grid[p] = col

    def stamp(self, other: PixelCanvas, ox: int = 0, oy: int = 0) -> None:
        for (x, y), col in other.grid.items():
            if col[3] == 255:
                self.px(ox + x, oy + y, col)
            else:
                self.blend_px(ox + x, oy + y, col)

    def draw_sprite(self, rows: list[str], palette: dict[str, str | None], ox: int, oy: int) -> None:
        for y, row in enumerate(rows):
            for x, ch in enumerate(row):
                col = palette.get(ch)
                if col:
                    self.px(ox + x, oy + y, col)

    def to_image(self, scale: int = 4, bg: RGBA = (0, 0, 0, 0)) -> Image.Image:
        img = Image.new('RGBA', (self.w, self.h), bg)
        px = img.load()
        for (x, y), col in self.grid.items():
            if bg[3] == 0:
                px[x, y] = col
            elif col[3] == 255:
                px[x, y] = col
            else:
                br, bgc, bb, _ = bg
                a = col[3] / 255.0
                px[x, y] = (
                    int(col[0] * a + br * (1 - a)),
                    int(col[1] * a + bgc * (1 - a)),
                    int(col[2] * a + bb * (1 - a)),
                    255,
                )
        if scale > 1:
            return img.resize((self.w * scale, self.h * scale), Image.NEAREST)
        return img


# ============================================================================
# 1. TRUE KAIROSOFT CHIBI CHARACTER ENGINE (measured on exact 427x240 1x grids!)
# ============================================================================

# Exact warm golden-peach Kairosoft skin ramp (sampled from Burger Bistro / Camp / Cafe / GDS):
# Notice: NO harsh glaring white stripe down the whole face — warm cream S (#ffdca6) between eyes,
# soft pale ivory W (#fff6d8) ONLY on the single lower-eye nose row, and soft warm rose-peach
# cheek blush B (#f5a08c) at the outer cheek corners!
KAIRO_SKIN_PAL: dict[str, str | None] = {
    '.': None,
    'o': '#241612',  # crisp warm-espresso character outline
    'W': '#fff6d8',  # subtle 1-row warm ivory nose highlight
    'S': '#ffdca6',  # plump warm cream-peach base skin
    'B': '#f5a08c',  # signature soft rosy-peach cheek/forehead blush!
    's': '#e69f73',  # warm ear & chin shading
    'd': '#bd7852',  # deep jaw/neck edge shade
    'e': '#7a4d30',  # eye top/bottom warm brown lash
    'E': '#241d19',  # eye center dark pupil
    'M': '#f74d56',  # cheerful coral-red mouth
}


def build_kairo_char_v2(
    facing: str = 'right',
    hair: tuple[str, str, str, str] = ('#241510', '#4a291a', '#754128', '#a36442'),
    outfit: dict[str, str] | None = None,
    hairstyle: str = 'rounded',
    body_style: str = 'jacket',
    accessory_pal: dict[str, str] | None = None,
    eye_height: int = 3,
    seated: bool = False,
    floor_shadow: bool = True,
) -> PixelCanvas:
    """
    True Kairosoft Chibi Character (~13w x 23h standing, ~12w x 18h seated behind desk).
    Built directly on exact native 1x coordinates measured from Burger Bistro / Camp / Cafe / GDS:
      - Plump rounded dome head (~12w x 13h, >52% of total height!)
      - Wide 8px inner face with soft rosy cheek blush (B) and 1-row subtle ivory nose glow (W)
      - Compact chubby 3/4 torso (12w x 6h!) with rounded shoulders & curved outward arms
      - Compact legs (2px!) + shoes (2px!) + 2px soft elliptical floor shadow!
    """
    h_out, h_dk, h_md, h_hi = hair
    pal = dict(KAIRO_SKIN_PAL)
    pal.update({
        'O': h_out,
        'H': h_dk,
        'h': h_md,
        'L': h_hi,
    })
    if outfit:
        pal.update(outfit)
    else:
        # Classic Burger Bistro blue open jacket over cream shirt + dark jeans + sneakers!
        pal.update({
            'J': '#1f7ae0',  # jacket bright blue
            'j': '#1452a8',  # jacket deep blue
            'l': '#57a8ff',  # jacket sunlit shoulder
            'U': '#fff7d6',  # warm cream inner tee
            'u': '#e6d39c',  # tee shade
            'T': '#e83a48',  # accent tie / ribbon
            'P': '#383d47',  # dark charcoal pants
            'p': '#24272e',  # pants shadow
            'K': '#e6dfd5',  # sneaker highlight
            'k': '#9e8e7a',  # sneaker mid
        })
    if accessory_pal:
        pal.update(accessory_pal)

    # ---- FACE CORE (exact 8px interior width on cols 5..12 when facing RIGHT!) ----
    # Column map (16 cols, 0..15):
    #   Col 2: ear outer outline
    #   Col 3-4: cute peach ear + sideburn
    #   Col 5: left outer cheek (B blush / s shade)
    #   Col 6: left inner cheek (S)
    #   Col 7: LEFT EYE (e/E/e)
    #   Col 8-9: center nose bridge (S on pupil row, W ONLY on lower-eye row!)
    #   Col 10: RIGHT EYE (e/E/e)
    #   Col 11: right cheek (S / B blush on mouth row)
    #   Col 12: right 1px face outline (o)
    if eye_height == 2:
        # Compact 2px-eye face (exact Game Dev Story boss / Camp girl!)
        e_r0 = 'oSEWWSESo'  # Wait: let's assemble per-row with hair cleanly!
        face_rows_r = [
            'BSSEWWeSo',  # placeholder — built explicitly per hairstyle below for natural bangs!
        ]

    # Exact measured native head blocks (16 chars wide, STRICT column alignment:
    #   Left Eye = col 7, Nose Center = cols 8 & 9, Right Eye = col 10, Mouth = cols 8 & 9!)
    if hairstyle == 'spiky_sweep':
        # Sweeping lively hair (exact char_camp_boy_grid.png silhouette & plump 8px face!)
        #        0123456789ABCDEF  (eyes=7,A; nose/mouth=8,9)
        head = [
            '.....OOOOOOO....',
            '...OOHhhhhhhOO..',
            '.OOOhLLhLLhLLhO.',
            '.OhhhLLhLLhLLhO.',
            '..OOhhhHHhBShhO.',
            '..OOhhhHHBSBhhO.',
            '.OOhhhHeSSeSSHO.',
            '.OOhhhHESSESSSo.',
            '.OOOhHdeWWeSSSo.',
            '...OOdsSWWSSSSo.',
            '....OsBSMMSBo...',
            '.....oBsSSsBo...',
            '......ooOOoo....',
        ]
    elif hairstyle == 'headband_tufts':
        # Cute headband (sweeping down-right!) + twin fluffy side tufts (exact char_cafe_waitress_grid.png!)
        #        0123456789ABCDEF  (eyes=7,A; nose/mouth=8,9; crisp clean skin around eyes!)
        head = [
            '....OOOOOOOO....',
            '...OAAAAAAAOO...',
            '..OAAAAAAAAAhO..',
            '..OHhHhhHHhHAO..',
            '..OHhSSSSShHAO..',
            '.OOHhSSeSSeSHOO.',
            '.OHhHSSESSEShHO.',
            '.OHhHSSeWWeShHO.',
            '.OHhOosSWWSsoHO.',
            '.OHhO.oBMMBsoHO.',
            '..OO...osSSso.O.',
            '.......ooOOoo...',
        ]
    elif hairstyle == 'neat_exec':
        # Plump rounded neat executive / developer hair (exact char_gds_boss_desk_grid.png, 12px tall head!)
        #        0123456789ABCDEF  (eyes=7,A; nose/mouth=8,9)
        head = [
            '.....OOOOOO.....',
            '...OOHhhhhHOO...',
            '..OHhLLhLLhHHO..',
            '..OHhhHSSBhHHO..',
            '..OHhBSSSSSSBO..',
            '.oSsHSSESSESSo..',
            '.oSsBSseWWeSSo..',
            '..osBSsSWWSSSo..',
            '....osBSMMSBo...',
            '.....oBsSSso....',
            '......ooOOoo....',
        ]
    else:
        # Classic plump rounded short hair (exact char_burger_man_grid.png!)
        #        0123456789ABCDEF  (eyes=7,A; nose/mouth=8,9)
        head = [
            '.....OOOOOO.....',
            '...OOHhhhhHOO...',
            '..OHhLLhLLhHHO..',
            '..OHhhHSSBhHHO..',
            '..OHhBSSSSSSBO..',
            '..OHhBSeSSeSSo..',
            '.oSsHSSESSESSo..',
            '.oSsBSseWWeSSo..',
            '..osBSsSWWSSSo..',
            '....osBSMMSBo...',
            '.....oBsSSso....',
            '......ooOOoo....',
        ]

    # ---- COMPACT CHUBBY 3/4 BODY BLOCKS (exact measured 6px torso + 2px pants + 2px shoes!) ----
    if seated:
        # Upper torso for seated desk pose (exact char_gds_boss_desk_grid.png!)
        #        0123456789ABCDEF
        body = [
            '....oJJUTUJJoo..',
            '...oJllJTJllJJo.',
            '...oJJJJTJllJJo.',
            '..oSSJJJJJJJJo..',
            '..oSSoJJJJJoo...',
            '....ooPPPPoo....',
        ]
    elif body_style == 'vest':
        # Quilted blue vest with center shirt seam + warm mustard sleeves + compact pants & boots!
        #        0123456789ABCDEF
        body = [
            '....oUUJJUJJUo..',
            '...oUUlJJUJJoUo.',
            '..oUUoJJjUJjJoUo',
            '..oUUoJJjUJjJoSo',
            '..oSSoJJjUJjJoSo',
            '...ooOPPPpPPPoo.',
            '.....oPPPpPPPo..',
            '....okKKkkKKko..',
            '....okkkkkkkko..',
        ]
    elif body_style == 'apron':
        # Cafe uniform + crimson ribbon + crisp white apron + compact legs & loafers!
        #        0123456789ABCDEF
        body = [
            '....oJJUTUJJoo..',
            '...oJJJTTTJJJJo.',
            '...oJoJTTJJJoJo.',
            '..oSSoJJJJJJoSo.',
            '..oSSoUUUUUUoSo.',
            '...ooOUUUUUUoo..',
            '.....oSSooSSo...',
            '....okKKkkKKko..',
            '....okkkkkkkko..',
        ]
    else:
        # Open blue jacket over warm cream tee + curved outward arms + plump hands + compact jeans & sneakers!
        #        0123456789ABCDEF
        body = [
            '....oJlUUUlJo...',
            '...oJllUUUllJo..',
            '..oJJoJUUUJJoJo.',
            '..oSSoJUUUJJoSo.',
            '..oSSoJuuuJJoSo.',
            '...ooOPPPpPPPoo.',
            '.....oPPPpPPPo..',
            '....oKkkookKkko.',
            '....ooooooooooo.',
        ]

    rows = head + body
    if facing == 'left':
        rows = [r[::-1] for r in rows]

    w = max(len(r) for r in rows) + 2
    h = len(rows) + 3
    c = PixelCanvas(w, h)

    if floor_shadow and not seated:
        # Authentic 2px-tall soft translucent elliptical Kairosoft floor shadow!
        bot = rows[-1]
        xs = [i for i, ch in enumerate(bot) if ch != '.']
        if xs:
            x0, x1 = xs[0] + 1, xs[-1] + 1
            by = len(rows)
            c.hline(x0 - 1, x1 + 1, by, (28, 30, 38, 95), blend=True)
            c.hline(x0, x1, by + 1, (28, 30, 38, 65), blend=True)

    c.draw_sprite(rows, pal, 1, 1)
    return c


# ============================================================================
# 2. TRUE ISOMETRIC FURNITURE & PROP BUILDERS (measured on exact 1x grids!)
# ============================================================================

def draw_kairo_exec_chair_v2(c: PixelCanvas, ox: int, oy: int, facing: str = 'left') -> None:
    """
    True 3D Isometric Tufted Executive Office Chair (measured on char_gds_boss_desk_grid.png!):
    - Wide angled cushioned backrest (10px wide x 14px tall) in true 2:1 isometric plane!
    - Subtle button tufts, crisp 1px dark steel outline, curved side armrest & wheeled floor pedestal!
    `ox, oy` = top-center of backrest.
    """
    # For facing='left' (boss sitting behind desk looking ↙, chair is behind his RIGHT back):
    # Backrest top edge slopes DOWN-RIGHT (↘): (ox, oy) -> (ox + 10, oy + 5), height 12px!
    ch = PixelCanvas(c.w, c.h)
    out = '#24252b'
    hi = '#9da0a8'
    md = '#7a7d85'
    dk = '#565861'
    tuft = '#3d3f47'

    if facing == 'left':
        # Cushioned backrest polygon sloping DOWN-RIGHT (steps=6 -> 12px wide, 13px tall)
        steps = 6
        bh = 13
        for s in range(steps):
            for sub in (0, 1):
                u = s * 2 + sub
                x = ox + u
                y_top = oy + s
                for dz in range(bh):
                    # Chamfer corners softly for ergonomic rounded cushion
                    if (u == 0 and dz in (0, bh - 1)) or (u == steps * 2 - 1 and dz in (0, bh - 1)):
                        continue
                    if dz <= 1:
                        col = hi
                    elif dz <= 5:
                        col = md
                    elif dz <= bh - 3:
                        col = dk
                    else:
                        col = tuft
                    # Subtle Kairosoft leather button tufts!
                    if u in (3, 7) and dz in (4, 8):
                        col = tuft
                    elif u in (4, 8) and dz in (4, 8):
                        col = hi
                    ch.px(x, y_top + dz, col)
        # Curved lower seat & armrest cushion wrapping down-left
        for dx in range(-4, 7):
            for dy in range(0, 4):
                ch.px(ox + dx, oy + bh + dy - 1, md if dy == 0 else dk)
        ch.outline_silhouette(set(ch.grid.keys()), out)
        # Crisp interior seam separating backrest from lower seat bolster
        ch.iso_seg_dr(ox + 1, oy + bh - 2, 5, out)
    else:
        # Mirror cleanly for facing='right' (chair behind character's LEFT back!)
        steps = 6
        bh = 13
        for s in range(steps):
            for sub in (0, 1):
                u = s * 2 + sub
                x = ox - u
                y_top = oy + s
                for dz in range(bh):
                    if (u == 0 and dz in (0, bh - 1)) or (u == steps * 2 - 1 and dz in (0, bh - 1)):
                        continue
                    if dz <= 1:
                        col = hi
                    elif dz <= 5:
                        col = md
                    elif dz <= bh - 3:
                        col = dk
                    else:
                        col = tuft
                    if u in (3, 7) and dz in (4, 8):
                        col = tuft
                    elif u in (4, 8) and dz in (4, 8):
                        col = hi
                    ch.px(x, y_top + dz, col)
        for dx in range(-6, 5):
            for dy in range(0, 4):
                ch.px(ox + dx, oy + bh + dy - 1, md if dy == 0 else dk)
        ch.outline_silhouette(set(ch.grid.keys()), out)
        ch.iso_seg_dl(ox - 1, oy + bh - 2, 5, out)

    c.stamp(ch)


def draw_kairo_open_desk_v2(
    c: PixelCanvas,
    ox: int,
    oy: int,
    a: int = 7,
    b: int = 16,
    z_h: int = 12,
    with_console: bool = True,
) -> None:
    """
    True Game Dev Story Wide Executive Open-Knee Desk (measured on char_gds_boss_desk_grid.png!):
    - Wide sleek proportions (b=16 long front-left vs a=7 depth!)
    - Crisp 2px thick tabletop with signature 1px warm-cream rim bevel + 1px dark underside crease
    - Left wooden leg panel + Right solid drawer pedestal + TRUE OPEN SHADOWED KNEE SPACE in middle!
    - Vibrant emerald-green isometric desk mat & sleek angled workstation keyboard console!
    """
    out = '#2b1e16'
    top_base = '#cfa98a'
    top_hi = '#dfc0a6'
    bevel_l = '#f5e6d6'
    bevel_r = '#fff5eb'
    lip_dk = '#593f2e'
    wood_l = '#9e7a60'
    wood_l_dk = '#7d5f4a'
    wood_r = '#b89276'
    wood_r_dk = '#8f6d54'
    knee_dk = '#3b2e26'
    knee_sh = '#29201b'

    lx, ly = ox - 2 * a, oy + a
    fx, fy = ox + 2 * (b - a), oy + a + b
    rx, ry = ox + 2 * b, oy + b

    # 1. Ground contact shadow directly under desk footprint
    c.iso_diamond(ox + (b - a), oy + a + b + z_h - 1, a + b + 2, (a + b) // 2 + 1, (26, 22, 20, 62), blend=True)

    # 2. Inner recessed back knee-wall & dark shadowed floor cavity (painted BEFORE outer legs!)
    # Warm dark shadow underneath desk + lighter shadowed floor strip along bottom for 3D depth!
    for dv in range(4, b - 4):
        bx = lx + 2 * dv
        by = ly + dv
        for dz in range(3, z_h):
            if dz <= 5:
                col = knee_sh
            elif dz <= z_h - 3:
                col = knee_dk
            else:
                col = '#4f4038'  # subtle shadowed floor depth inside knee cavity!
            c.px(bx, by + dz, col)
            c.px(bx + 1, by + dz, col)
        c.blend_px(bx, by + z_h, (24, 20, 18, 95))
        c.blend_px(bx + 1, by + z_h, (24, 20, 18, 95))

    # 3. Tabletop surface (with vibrant emerald-green desk mat centered on back-right!)
    def desk_top(u: int, v: int, x: int, y: int) -> str:
        # Green mat sits cleanly near back-center of desk: u in [1..a-3], v in [5..b-4]
        if 1 <= u <= a - 3 and 5 <= v <= b - 4:
            return '#5cd65c' if (u == 1 or v == b - 4) else '#38b542'
        return top_hi if (x + y) % 5 == 0 else top_base

    c.iso_top_plane(ox, oy, a, b, desk_top)

    # 4. Front-Left fascia + Left Leg Pillar + Right Pedestal Side (with REAL open knee cutout!)
    def left_wall(u: int, dz: int, w: int, h: int) -> str | None:
        # Top 2px overhanging desk edge fascia across full length
        if dz == 0:
            return bevel_l
        if dz == 1:
            return wood_l
        if dz == 2:
            return lip_dk  # signature crisp 1px dark crease under tabletop!
        # Left leg pedestal: u in [1..7]
        if 1 <= u <= 7:
            if u in (1, 7) or dz == h - 1:
                return out
            if u in (2, 6):
                return wood_l_dk
            return wood_l
        # Right drawer pedestal front-left face: u in [w-8..w-1]
        if w - 8 <= u <= w - 1:
            if u == w - 8 or dz == h - 1:
                return out
            if dz in (5, 8):
                return wood_l_dk
            return wood_l
        # Open knee cavity (already painted recessed dark behind!)
        return None

    c.iso_wall_left(lx, ly, b, z_h, left_wall)

    # 5. Front-Right sunlit side panel (solid drawer pedestal side!)
    def right_wall(u: int, dz: int, w: int, h: int) -> str:
        if dz == 0:
            return bevel_r
        if dz == 1:
            return wood_r
        if dz == 2:
            return lip_dk
        if dz == h - 1:
            return out
        # Subtle wood panel bevel inset
        if 2 <= u <= w - 3 and 4 <= dz <= h - 3:
            return wood_r_dk if (u == 2 or dz == 4) else wood_r
        return wood_r

    c.iso_wall_right(fx, fy - 1, a, z_h, right_wall)

    # 6. Crisp 1px structural outer outline ONLY on the true outer silhouette edges!
    c.iso_seg_dl(ox - 1, oy - 1, a, out)
    c.iso_seg_dr(ox, oy - 1, b, out)
    c.vline(lx - 1, ly, ly + 2, out)        # left lip edge
    c.vline(lx, ly + 3, ly + z_h - 1, out)  # recessed left leg edge
    c.vline(rx, ry, ry + z_h - 1, out)      # right side edge
    c.vline(fx - 1, fy, fy + z_h - 2, lip_dk)  # front corner wood crease
    # Bottom ground line under pedestals
    c.iso_seg_dr(lx + 1, ly + z_h, 4, out)
    c.iso_seg_dr(fx - 8, fy + z_h - 4, 4, out)
    for du in range(a):
        c.px(fx + 2 * du, fy + z_h - 1 - du, out)
        c.px(fx + 2 * du + 1, fy + z_h - 1 - du, out)

    # 7. Sleek Isometric Workstation Keyboard / Console resting cleanly on desk mat!
    if with_console:
        con = PixelCanvas(c.w, c.h)
        cx, cy = ox + 3, oy + 7
        ca, cb, ch_z = 3, 9, 2

        def con_top(u: int, v: int, x: int, y: int) -> str:
            # Crisp keycap texture on pale silver-grey angled console deck
            if u == 1 and 1 <= v <= cb - 2:
                return '#e8ecf2' if (x + y) % 2 == 0 else '#888d99'
            return '#c4c9d4' if u == 0 else '#a4aab8'

        con.iso_box(
            cx, cy, a=ca, b=cb, z_h=ch_z,
            top_fn=con_top,
            left_fn='#686d78',
            right_fn='#808694',
            top_bevel_l='#dfe4ed',
            top_bevel_r='#eef2f7',
            outline_col='#24272e',
        )
        c.stamp(con)


def draw_kairo_vending_v2(c: PixelCanvas, ox: int, oy: int, scheme: str = 'cobalt') -> None:
    """
    Exact 1:1 Kairosoft Drink Vending Machine (measured on prop_hss_vending_grid.png, 20w x 33h!):
    - EXACT 2:1 sloped neon-lime header banner fading brighter top-right
    - DARK CHARCOAL showcase interior (#343b47) so bright colorful 1x2/1x3 bottles POP vividly!
    - Sloped bottle shelves following exact 2:1 isometric diagonal (NO weird sheared grid!)
    - Sloped dark dispensing chute with bright silver-white flap bars + deep narrow right side!
    """
    a, b, z_h = 3, 6, 22
    lx, ly = ox - 2 * a, oy + a
    fx, fy = ox + 2 * (b - a), oy + a + b

    # Soft floor shadow
    c.iso_diamond(ox + (b - a) - 1, oy + a + b + z_h, a + b + 2, (a + b) // 2 + 1, (22, 26, 38, 68), blend=True)

    if scheme == 'cobalt':
        c_top, c_top_hi = '#3c68ed', '#6e98ff'
        c_front, c_side, c_side_in = '#2448c7', '#1a369e', '#112578'
        c_out = '#0b143b'
        banner_l, banner_m, banner_r = '#5ce629', '#8bf252', '#c8fa9e'
    else:
        c_top, c_top_hi = '#f25549', '#ff857a'
        c_front, c_side, c_side_in = '#d43126', '#ab2018', '#851610'
        c_out = '#3d0b08'
        banner_l, banner_m, banner_r = '#ffd938', '#ffea75', '#fff8c4'

    drinks = [
        ('#b8f230', '#63b814'),  # lime soda
        ('#fff278', '#f29a1f'),  # orange juice
        ('#ffdce8', '#ff6384'),  # strawberry milk
        ('#d8f7ff', '#38c7f5'),  # sports drink
        ('#fff6d6', '#e0a838'),  # milk tea
        ('#ff708a', '#d92638'),  # cola
    ]

    def top_fn(u: int, v: int, x: int, y: int) -> str:
        return c_top_hi if (u == 0 or v == 0) else c_top

    def left_fn(u: int, dz: int, w: int, h: int) -> str:
        # w = 12, h = 22. Notice `dz` is already relative to the 2:1 sloped top edge —
        # so constant `dz` rows AUTOMATICALLY slope along the exact 2:1 isometric diagonal!
        if 1 <= u <= w - 2 and 2 <= dz <= 15:
            # 3px sloped neon banner at top of display window (dz = 2, 3, 4)!
            if dz == 2:
                return banner_l if u < 4 else (banner_m if u < 8 else banner_r)
            if dz == 3:
                return banner_m if u < 6 else banner_r
            if dz == 4:
                return '#343b47'  # dark glass top inner lip!
            # 3 shelves of bright 1x2 bottles against DARK CHARCOAL interior (#343b47)!
            # Shelves at dz = (5..7), (9..11), (13..15) with 1px shelf rail at dz=8, 12
            if dz in (8, 12):
                return '#4d73d9' if scheme == 'cobalt' else '#8f2924'
            row_i = (dz - 5) // 4
            sub_y = (dz - 5) % 4
            if u % 2 == 1:
                # 1px bottle column!
                hi_c, lo_c = drinks[(u + row_i * 2) % len(drinks)]
                if sub_y == 0:
                    return hi_c
                if sub_y == 1:
                    return hi_c
                return lo_c
            return '#383f4d' if (u + dz) % 2 == 0 else '#4c5463'  # DARK recessed showcase interior!

        # Coin/button slot on left side below window (u=1..2, dz=17..18)
        if u in (1, 2) and dz in (17, 18):
            return '#cfd6e3' if dz == 17 else '#6d778a'

        # Dark recessed dispensing chute at bottom (u=2..w-3, dz=17..20) with bright white flap!
        if 2 <= u <= w - 3 and 17 <= dz <= 20:
            if dz == 17:
                return '#1d2230'
            if dz == 18:
                return '#edf2fa' if u % 2 == 0 else '#b8c3d4'
            if dz == 19:
                return '#141824'
            return '#2c3347'

        return c_front

    def right_fn(u: int, dz: int, w: int, h: int) -> str:
        if 1 <= u <= w - 2 and 2 <= dz <= h - 3:
            return c_side_in
        return c_side

    c.iso_box(
        ox, oy, a=a, b=b, z_h=z_h,
        top_fn=top_fn, left_fn=left_fn, right_fn=right_fn,
        ridge_col=c_top_hi,
        top_bevel_l=c_top_hi,
        top_bevel_r=c_top_hi,
        outline_col=c_out,
    )


def draw_kairo_slanted_rack_v2(c: PixelCanvas, ox: int, oy: int) -> None:
    """
    True 3-Tier Stair-Stepped Isometric Wooden Magazine Rack (measured on prop_cafe_gacha_rack_grid.png!):
    - Built as ONE cohesive stepped oak cabinet (clean unified exterior outline, crisp wood shelf creases!)
    - Colorful tilted magazine covers with crisp white edges nestled inside warm oak side cheeks!
    `ox, oy` = top-back vertex of highest shelf.
    """
    wood_hi = '#e6b87a'
    wood_md = '#b57e42'
    wood_dk = '#7a4f22'
    out = '#3b2410'

    mag_sets = [
        [('#ff3d54', '#fff7d6'), ('#ffd93b', '#ff8296'), ('#38b6ff', '#ffffff')],
        [('#2ea8ff', '#ffe84d'), ('#ff75a0', '#fff4cc'), ('#57db48', '#ffffff')],
        [('#9be830', '#fffbe6'), ('#ff9824', '#ffffff'), ('#ff5470', '#ffe680')],
    ]

    # Soft floor shadow under full slanted footprint
    c.iso_diamond(ox - 1, oy + 18, 12, 6, (40, 28, 18, 55), blend=True)

    rack = PixelCanvas(c.w, c.h)
    for tier in range(3):
        tx = ox - tier * 3
        ty = oy + tier * 4
        zh = 12 - tier * 3

        def shelf_top(u: int, v: int, x: int, y: int, t: int = tier) -> str:
            if v in (0, 6):
                return wood_hi  # oak side cheek top!
            m_i = (v - 1) // 2
            c1, c2 = mag_sets[t][min(m_i, 2)]
            if (v - 1) % 2 == 0:
                return '#ffffff' if u == 0 else c1
            return c2

        def shelf_left(u: int, dz: int, w: int, h: int) -> str:
            if u <= 1 or u >= w - 2:
                return wood_dk
            if dz == 0:
                return wood_hi  # front shelf retaining lip!
            if dz == 1:
                return wood_md
            return wood_dk

        def shelf_right(u: int, dz: int, w: int, h: int) -> str:
            if dz == 0:
                return wood_hi
            return wood_md if dz < h - 1 else wood_dk

        # Draw WITHOUT per-tier black boxes so the 3 tiers merge seamlessly into ONE cabinet!
        rack.iso_box(
            tx, ty, a=2, b=7, z_h=zh,
            top_fn=shelf_top,
            left_fn=shelf_left,
            right_fn=shelf_right,
            ridge_col=wood_hi,
        )
        # Crisp warm dark-brown shelf retaining groove between tiers (subtle wood crease, not harsh black!)
        rack.iso_seg_dr(tx - 4, ty + 3, 7, '#593617')

    # Single unified warm-brown outer silhouette outline around the whole stepped cabinet!
    rack.outline_silhouette(set(rack.grid.keys()), out)
    c.stamp(rack)


def draw_kairo_gachapon_v2(c: PixelCanvas, cx: int, cy: int) -> None:
    """
    Exact 1:1 Cafe Master Story Glossy Red Gachapon Machine (measured on prop_cafe_gacha_rack_grid.png, 13w x 29h!):
    - Gleaming red domed cap with pink-white top-left highlight
    - Transparent soft-steel-blue glass globe packed with vivid colorful capsules (NO black outline!)
    - Silver metallic coin-dial front housing
    - Glossy flared red cylindrical pedestal with crisp bright pink-white horizontal specular band!
    `cx, cy` = bottom center of pedestal.
    """
    # Floor shadow
    for dx in range(-6, 7):
        c.blend_px(cx + dx, cy + 1, (36, 24, 18, 68))

    # 1. Glossy red pedestal base + flared collar (13w x 13h)
    base_rows = [
        '...ddddddd...',
        '..dgWWgddrd..',
        '..dgWWgddrd..',
        '..dgggddRRd..',
        '..dRRrrrRRd..',
        '..dRkkrrRRd..',
        '..dRkkrrRRd..',
        '.dRRRrrrRRRd.',
        'dRPPPWWPPPRRd',
        'dRRRRRRRRRRdd',
        '.dRRrrrrrddd.',
        '..ddddddddd..',
    ]
    base_pal = {
        '.': None,
        'd': '#7a1214',  # deep crimson structural outline (no harsh black!)
        'r': '#bd1919',  # crimson shadow
        'R': '#e82522',  # vivid Kairosoft glossy red
        'P': '#ff7575',  # bright pink-red specular band!
        'W': '#fff0f0',  # specular white glint
        'g': '#a8b0bd',  # silver coin dial housing
        'k': '#2b181a',  # dark dispensing slot
    }
    c.draw_sprite(base_rows, base_pal, cx - 6, cy - 11)

    # 2. Translucent glass capsule globe (radius=6, soft steel-blue rim, NO black outline!)
    # Hand-crafted capsule clusters inside glass matching prop_cafe_gacha_rack_grid.png sparkle!
    gx, gy = cx, cy - 17
    globe_rows = [
        '....bbbbbbb....',
        '..bbWWwwccbbb..',
        '.bWWwppccyyccb.',
        '.bWwpPPcYyycWb.',
        'bWWwppRRYyCCcWb',
        'bWwcggRRMmCCcWb',
        'bwwggGGMMmmCCwb',
        'bcggGGYYmmPPcwb',
        '.bcyyYYmmPPccb.',
        '.bccyYmmPPccbb.',
        '..bbbccccccbb..',
        '....bbbbbbb....',
    ]
    globe_pal = {
        '.': None,
        'b': '#7294b5',  # soft steel-blue glass rim (NO black!)
        'c': '#a8d2f0',  # translucent pale cyan glass tint
        'w': '#dff4ff',  # bright glass reflection
        'W': '#ffffff',  # pure white specular glare
        'p': '#ff99cc', 'P': '#ff4db8',  # pink capsules
        'R': '#ff3b5c',                  # red capsules
        'y': '#fff480', 'Y': '#ffe01a',  # yellow capsules
        'g': '#9cf552', 'G': '#47d92e',  # lime capsules
        'C': '#38d6ff',                  # cyan capsules
        'm': '#ff9c38', 'M': '#e84dff',  # orange/magenta capsules
    }
    c.draw_sprite(globe_rows, globe_pal, gx - 7, gy - 6)

    # 3. Gleaming crimson dome cap on top of globe
    cap_rows = [
        '...ddd...',
        '..dRPdd..',
        '.dRPPrrd.',
        'dRRPrrrdd',
        '.ddddddd.',
    ]
    c.draw_sprite(cap_rows, base_pal, cx - 4, cy - 26)


def draw_kairo_potted_plant_v2(c: PixelCanvas, cx: int, cy: int) -> None:
    """
    Exact 1:1 Cafe Master Story Lush Potted Plant (measured on prop_cafe_gacha_rack_grid.png!):
    - Round dark-slate ceramic pot with bright vertical white-grey specular reflection
    - Lush organic 4-tone emerald foliage cluster with NO harsh black outline!
    `cx, cy` = bottom center of ceramic pot.
    """
    for dx in range(-4, 5):
        c.blend_px(cx + dx, cy + 1, (28, 24, 20, 62))
    pot_rows = [
        '.ddddddd.',
        'dGGWWGGgd',
        'dGGWWGGgd',
        'dGgWWgGgd',
        '.dgWWggd.',
        '..ddddd..',
    ]
    pot_pal = {'.': None, 'd': '#363940', 'g': '#5c6069', 'G': '#7d828c', 'W': '#dfe4eb'}
    c.draw_sprite(pot_rows, pot_pal, cx - 4, cy - 5)

    # Lush airy organic leafy crown (4 sunlit greens, NO black outline!)
    leaf_rows = [
        '.....L..L....',
        '...L.lG.lG...',
        '..LlGlGGGlG..',
        '.LlGGlGGGlGd.',
        '.lGGlGGdGGlG.',
        'lGGdGGGlGGdGd',
        '.dGGlGdGGlGd.',
        '..dGGdGGdGd..',
        '...dG.dG.d...',
    ]
    leaf_pal = {'.': None, 'L': '#9ef03c', 'l': '#63c924', 'G': '#2d941c', 'd': '#175914'}
    c.draw_sprite(leaf_rows, leaf_pal, cx - 6, cy - 14)


def draw_kairo_lush_tree_v2(c: PixelCanvas, cx: int, cy: int, radius_x: int = 12, radius_y: int = 14) -> None:
    """
    True Kairosoft Lush Rounded Canopy Tree (measured on prop_camp_tree_grid.png!):
    - Organic notched ovoid silhouette outlined in 1px dark forest green (#145c0c, NEVER black!)
    - 4-tone sunlit leaf-cluster shading (warm yellow-lime arches -> vivid green -> mid -> deep shade)
    - Textured warm brown trunk + soft translucent elliptical floor shadow!
    `cx, cy` = base of trunk on floor.
    """
    # 1. Soft translucent elliptical floor shadow
    c.iso_diamond(cx, cy + 1, radius_x - 2, max(3, (radius_x - 2) // 2), (24, 38, 18, 65), blend=True)

    # 2. Sturdy textured warm chestnut trunk
    for dy in range(0, 8):
        c.px(cx - 2, cy - dy, '#4a2812')
        c.px(cx - 1, cy - dy, '#8c5228' if dy % 2 == 0 else '#75421e')
        c.px(cx, cy - dy, '#a86938' if dy % 2 == 0 else '#8c5228')
        c.px(cx + 1, cy - dy, '#633617')
        c.px(cx + 2, cy - dy, '#3d200e')

    # 3. Organic notched leafy canopy centered above trunk
    ky = cy - radius_y - 3
    canopy: set[tuple[int, int]] = set()
    for dy in range(-radius_y, radius_y + 1):
        # Slightly wider fuller lower crown, gently tapered rounded top
        t = (dy + radius_y) / (2.0 * radius_y)  # 0 at top, 1 at bottom
        width_mod = 0.86 + 0.20 * (1.0 - abs(t - 0.62) * 1.6)
        # Organic multi-lobe scalloped leaf-tuft bumps along contour (lush Kairosoft canopy!)
        bump = 0.0
        if (dy + radius_y) % 4 in (1, 2):
            bump += 0.14
        if abs(dy) < radius_y - 3 and (abs(dy) % 3 == 0):
            bump += 0.08
        for dx in range(-radius_x - 3, radius_x + 4):
            nx = dx / (radius_x * width_mod)
            ny = dy / float(radius_y)
            d2 = nx * nx + ny * ny - bump
            if d2 <= 1.0:
                canopy.add((cx + dx, ky + dy))

    # Paint 4-tone clustered sunlit foliage inside canopy
    for (x, y) in canopy:
        dx = x - cx
        dy = y - ky
        is_rim = any((x + ox, y + oy) not in canopy for ox, oy in ((-1, 0), (1, 0), (0, -1), (0, 1)))
        if is_rim:
            c.px(x, y, '#145c0c')
            continue
        light = -(dy / float(radius_y)) * 0.68 - (dx / float(radius_x)) * 0.25
        # Organic 3px scalloped leaf-cluster tufts (matching prop_camp_tree_grid.png!)
        tx = (x + (y // 3) * 2) % 4
        ty = y % 3
        is_tuft_hi = (ty == 0 and tx in (1, 2)) or (ty == 1 and tx == 1)
        is_tuft_sh = (ty == 2 and tx in (0, 3))
        if light > 0.30 or (light > 0.05 and is_tuft_hi):
            col = '#99eb38' if (light > 0.42 or is_tuft_hi) else '#74d428'
        elif light > -0.15 or (light > -0.35 and is_tuft_hi):
            col = '#52bf1f' if not is_tuft_sh else '#389e16'
        elif light > -0.48:
            col = '#2a8514' if not is_tuft_sh else '#1c6b10'
        else:
            col = '#196610'
        c.px(x, y, col)


def draw_kairo_wood_cabin_v2(c: PixelCanvas, ox: int, oy: int) -> None:
    """
    True Kairosoft Cozy Gabled Wooden Log Cabin (measured on prop_camp_cabin_grid.png!):
    - Warm cedar pitched gable roof with isometric shingle seams, pale cream bargeboard trim,
      and rich warm terracotta-umber outlines (#5e2b12 — ZERO harsh pitch-black roof outline!)
    - Front-Left triangular log gable end with sunlit sky-blue attic window + warm walls + door!
    - Front-Right timber side wall sheltered under overhanging eave shadow with bright windows!
    `ox, oy` = top-right ridge peak of roof.
    """
    roof_out = '#542610'
    barge_hi = '#f5cfa0'
    barge_md = '#d49860'
    eave_sh = '#4a210f'
    shingle_hi = '#c26b36'
    shingle_md = '#a35224'
    shingle_seam = '#7a3816'
    wall_l_hi = '#f0c492'
    wall_l_md = '#d69f69'
    wall_l_dk = '#b57b47'
    wall_r_hi = '#a66d3f'
    wall_r_dk = '#7a4b28'

    # 1. Soft isometric shadow under cabin footprint
    c.iso_diamond(ox - 10, oy + 36, 26, 13, (28, 34, 20, 58), blend=True)

    # 2. Cabin lower walls (Front-Left log facade facing ↙ + Front-Right sheltered side facing ↘)
    # Wall top-center sits below roof peak: wall_ox = ox - 9, wall_oy = oy + 14, a=10, b=11, z_h=14
    wx, wy = ox - 11, oy + 15
    wa, wb, wzh = 10, 12, 13

    def wall_left_fn(u: int, dz: int, w: int, h: int) -> str:
        # Horizontal warm log planks + crisp bright cream windows & doorway!
        if dz <= 1:
            return eave_sh if dz == 0 else '#8a552e'  # deep cast roof shadow!
        # Cozy cream-framed doorway (u in [15..20], dz in [4..h-1])
        if 15 <= u <= 20 and dz >= 4:
            if u in (15, 20) or dz == 4:
                return '#693c1e'
            return '#fff7e6' if u in (17, 18) and dz <= 8 else '#e8dbc5'
        # Bright sunlit square cabin window (u in [5..11], dz in [4..9])
        if 5 <= u <= 11 and 4 <= dz <= 9:
            if u in (5, 11) or dz in (4, 9):
                return '#6e4021'
            if u == 8 or dz == 7:
                return '#8c5530'
            return '#ffffff' if dz == 5 else '#dff5ff'
        # Horizontal log plank stripes
        if dz % 3 == 0:
            return wall_l_dk
        return wall_l_hi if dz % 3 == 1 else wall_l_md

    def wall_right_fn(u: int, dz: int, w: int, h: int) -> str:
        if dz <= 2:
            return eave_sh if dz <= 1 else '#593319'
        if 5 <= u <= 13 and 5 <= dz <= 9:
            if u in (5, 13) or dz in (5, 9):
                return '#4d2b15'
            return '#b8e8ff' if (u + dz) % 3 == 0 else '#7ac4e6'
        return wall_r_dk if dz % 3 == 0 else wall_r_hi

    c.iso_box(
        wx, wy, a=wa, b=wb, z_h=wzh,
        top_fn=wall_l_md,
        left_fn=wall_left_fn,
        right_fn=wall_right_fn,
        ridge_col='#5e3419',
        outline_col='#4a2612',
    )

    # 3. Triangular Front-Left Gable Wall Fill (above Front-Left wall, beneath pitched eaves!)
    # Gable apex sits at (gx, gy) = (wx - 2*wa + wb, wy + wa + wb//2 - 10)
    # Wait: Front-Left wall runs from Left (wx - 2*wa, wy + wa) to Front (wx + 2*(wb - wa), wy + wa + wb)!
    lx_w, ly_w = wx - 2 * wa, wy + wa
    fx_w, fy_w = wx + 2 * (wb - wa), wy + wa + wb
    gable_apex_x = (lx_w + fx_w) // 2
    gable_apex_y = (ly_w + fy_w) // 2 - 11
    for y in range(gable_apex_y, fy_w):
        # Left roof slope goes DOWN-LEFT (-1.4x per y); Right roof slope goes DOWN-RIGHT (+1.1x per y)
        dy = y - gable_apex_y
        x_lo = max(lx_w + 1, int(gable_apex_x - dy * 1.45))
        x_hi = min(fx_w - 1, int(gable_apex_x + dy * 1.15))
        for x in range(x_lo, x_hi + 1):
            # Clip to above the Front-Left wall top edge!
            wall_top_y = ly_w + (x - lx_w) // 2
            if y < wall_top_y:
                c.px(x, y, wall_l_hi if y % 3 == 1 else (wall_l_dk if y % 3 == 0 else wall_l_md))
    # Cute cyan-glazed attic loft window nestled inside the warm triangular gable!
    for dy in range(3, 8):
        for dx in range(-2, 3):
            ax, ay = gable_apex_x + dx, gable_apex_y + dy
            if dy == 3 or dy == 7 or abs(dx) == 2:
                c.px(ax, ay, '#5e351a')
            else:
                c.px(ax, ay, '#ffffff' if (dx == -1 and dy == 4) else '#52d6ff')

    # 4. Pitched Cedar Shingle Gable Roof (ridge runs UP-RIGHT from gable_apex to back_apex!)
    # Ridge runs along 2:1 UP-RIGHT: 11 steps -> dx=+22, dy=-11!
    ridge_steps = 11
    roof = PixelCanvas(c.w, c.h)
    # Draw Front-Right sunny pitched slope (sweeping from ridge DOWN-RIGHT with generous cozy eave overhang!)
    slope_h = 15
    for r in range(ridge_steps):
        rx_r = gable_apex_x + 2 * r
        ry_r = gable_apex_y - r
        for d in range(slope_h):
            # Each pitch row drops down-right along slope
            sx = rx_r + int(round(d * 1.15))
            sy = ry_r + d
            if d % 3 == 2:
                col = shingle_seam
            elif (r + d) % 4 == 0:
                col = shingle_hi
            else:
                col = shingle_md
            roof.px(sx, sy, col)
            roof.px(sx + 1, sy, col)
            roof.px(sx + 2, sy, col)
    # Draw crisp overhanging Left slope edge along top-back (from gable_apex going down-left!)
    for r in range(ridge_steps):
        rx_r = gable_apex_x + 2 * r
        ry_r = gable_apex_y - r
        for d in range(1, 5):
            sx = rx_r - int(round(d * 1.35))
            sy = ry_r + d
            # Only visible along the back-left top sliver!
            if r < 2 or d <= 2:
                roof.px(sx, sy, barge_hi if d == 1 else shingle_md)
                roof.px(sx - 1, sy, barge_hi if d == 1 else shingle_md)

    # Signature 2px pale cream-peach wood bargeboard trim framing the front triangular gable!
    for d in range(0, 12):
        # Left bargeboard going down-left from apex
        bx_l = gable_apex_x - int(round(d * 1.45))
        by_l = gable_apex_y + d
        roof.px(bx_l, by_l, barge_hi)
        roof.px(bx_l - 1, by_l, barge_hi)
        roof.px(bx_l, by_l + 1, eave_sh)
    for d in range(0, slope_h + 1):
        # Front-Right bargeboard going down-right from apex
        bx_r = gable_apex_x + int(round(d * 1.15))
        by_r = gable_apex_y + d
        roof.px(bx_r, by_r, barge_hi)
        roof.px(bx_r + 1, by_r, barge_md)
        roof.px(bx_r - 1, by_r + 1, eave_sh)

    # Warm terracotta-umber outer roof silhouette (NO harsh pitch-black!)
    roof.outline_silhouette(set(roof.grid.keys()), roof_out)
    c.stamp(roof)


# === REUSABLE KAIROSOFT ARCHITECTURAL & NATURE PRIMITIVES ===

def draw_stone_plinth(c: PixelCanvas, cx: int, cy: int, rx: int, ry: int, thickness: int = 6, top_fn=None) -> None:
    """
    Authentic Kairosoft un-outlined architectural stone plinth (Castle / Botanical Garden style).
    Top-right sunlit: Front-Right cutaway is LIGHTER (#959ca4), Front-Left cutaway is SHADED (#6d747d).
    """
    # Soft stepped drop shadow floating beneath plinth
    c.iso_diamond(cx, cy + thickness + 1, rx, ry, (28, 34, 44, 52), blend=True)

    # Un-outlined vertical cutaway faces (NO black border!)
    for x in range(cx - rx, cx + rx + 1):
        dx = x - cx
        edge_y = cy + (rx - abs(dx)) // 2
        for dz in range(1, thickness + 1):
            if dx < 0:
                # Shaded Front-Left stone face
                col = '#7a818a' if dz == 1 else ('#697078' if dz <= thickness - 2 else '#5c636b')
            else:
                # Sunlit Front-Right stone face
                col = '#a3aab3' if dz == 1 else ('#8e959e' if dz <= thickness - 2 else '#7d848d')
            c.px(x, edge_y + dz, col)

    # Top surface
    def default_top(x: int, y: int, dx: int, dy: int):
        dist = abs(dx) + 2 * abs(dy)
        if dist >= rx - 3:
            # Crisp bright curb highlight along front-right sunlit rim
            if dx >= 0 and dy >= 0 and dist >= rx - 1:
                return '#e2e6eb'
            return '#cfd5dc' if dx >= 0 else '#bcc2ca'
        return '#d7dce3' if ((x + y * 2) % 6 == 0) else '#c8ced6'

    c.iso_diamond(cx, cy, rx, ry, top_fn or default_top)


def draw_sakura_cloud(c: PixelCanvas, tx: int, ty: int, scale: str = 'md') -> None:
    """
    Authentic Kairosoft UN-OUTLINED misty sakura blossom tree (exact Shrine / Castle style!).
    Soft 5-tone pastel pink teardrop lit from Top-Right (brightest specular on upper-right!).
    """
    for dx in range(-2, 3):
        c.blend_px(tx + dx, ty + 1, (45, 36, 48, 60))
    c.px(tx, ty, '#784c32')
    c.px(tx, ty - 1, '#5c3823')

    # Palette from deepest bottom-left shade (0) to brightest top-right blossom glow (4)
    p = ['#bd7499', '#d990b6', '#f2b3d4', '#ffd6eb', '#fff5fa']
    if scale == 'sm':
        rows = [
            (-7, [(0, 4)]),
            (-6, [(-1, 2), (0, 3), (1, 4)]),
            (-5, [(-2, 1), (-1, 2), (0, 3), (1, 4), (2, 3)]),
            (-4, [(-2, 1), (-1, 2), (0, 2), (1, 3), (2, 2)]),
            (-3, [(-2, 0), (-1, 1), (0, 2), (1, 2), (2, 1)]),
            (-2, [(-1, 0), (0, 1), (1, 1)]),
        ]
    else:
        rows = [
            (-10, [(0, 4)]),
            (-9, [(-1, 3), (0, 4), (1, 4)]),
            (-8, [(-2, 2), (-1, 3), (0, 3), (1, 4), (2, 3)]),
            (-7, [(-2, 2), (-1, 2), (0, 3), (1, 4), (2, 3)]),
            (-6, [(-3, 1), (-2, 2), (-1, 2), (0, 3), (1, 3), (2, 3), (3, 2)]),
            (-5, [(-3, 1), (-2, 1), (-1, 2), (0, 2), (1, 3), (2, 2), (3, 2)]),
            (-4, [(-3, 0), (-2, 1), (-1, 1), (0, 2), (1, 2), (2, 2), (3, 1)]),
            (-3, [(-2, 0), (-1, 1), (0, 1), (1, 1), (2, 1)]),
            (-2, [(-1, 0), (0, 0), (1, 1)]),
        ]
    for dy, cols in rows:
        for dx, ci in cols:
            c.px(tx + dx, ty + dy, p[ci])


def draw_leafy_ficus(c: PixelCanvas, tx: int, ty: int, pot: bool = True) -> None:
    """
    Authentic Kairosoft airy radiating houseplant (exact Cafe Master Story / Game Dev Story plant!).
    Features dark ceramic pot with vertical specular stripe & jagged radiating multi-tone leaf clusters.
    """
    if pot:
        # Contact shadow
        for dx in range(-2, 4):
            c.blend_px(tx + dx, ty + 1, (24, 28, 30, 65))
        # Dark slate ceramic pot with vertical bright specular reflection!
        pot_rows = [
            '.ddddd.',
            'dGWWGGd',
            'dGWWGGd',
            'dGWWGGd',
            '.ddddd.',
        ]
        pot_pal = {'.': None, 'd': '#2a2c30', 'G': '#54575e', 'W': '#b8bdc4'}
        c.draw_sprite(pot_rows, pot_pal, tx - 3, ty - 4)
        # Woody dual stem
        c.px(tx - 1, ty - 5, '#6e472b'); c.px(tx + 1, ty - 5, '#593720')
        c.px(tx, ty - 6, '#6e472b')
        leaf_base_y = ty - 6
    else:
        for dx in range(-2, 3):
            c.blend_px(tx + dx, ty + 1, (20, 42, 22, 65))
        c.px(tx, ty, '#6e4528'); c.px(tx, ty - 1, '#54331d')
        leaf_base_y = ty - 2

    # Airy radiating leaf star-clusters (exact ref_cake_plant_zoom.png gaps + 4 sunlit greens!)
    leaf_rows = [
        '.....L..L....',
        '...L.lG.l....',
        '..lGlGGGlG...',
        '...dGGlGd....',
        '..L.lGGd.L...',
        '.lGlGGGlGlG..',
        'lGGdGGdGGGl..',
        '.dG.dGd.dGd..',
        '..d..d..d....',
    ]
    leaf_pal = {
        '.': None,
        'L': '#aef238',  # sunlit yellow-green tip
        'l': '#64cc22',  # bright leaf
        'G': '#2c961b',  # mid emerald
        'd': '#155414',  # deep pine shadow
    }
    c.draw_sprite(leaf_rows, leaf_pal, tx - 6, leaf_base_y - 8)


def draw_kairo_palm(c: PixelCanvas, tx: int, ty: int) -> None:
    """Miniature Kairosoft palm tree (exact Botanical Garden palm fronds!)."""
    # Trunk leaning slightly up-left
    trunk = [(0, 0, '#784c2e'), (1, 0, '#593720'), (0, -1, '#94623d'), (1, -1, '#6e4528'),
             (0, -2, '#784c2e'), (1, -2, '#593720'), (0, -3, '#94623d'), (1, -3, '#6e4528'),
             (0, -4, '#784c2e'), (1, -4, '#593720')]
    for dx, dy, col in trunk:
        c.px(tx + dx, ty + dy, col)
    fronds = [
        '.....L.....',
        '...L.l.L...',
        '.L.lGlGl.L.',
        'lGlGGGGGllG',
        'd.dGdGdGd.d',
        '..d.....d..',
    ]
    fpal = {'.': None, 'L': '#a6f036', 'l': '#5ac720', 'G': '#248c18', 'd': '#124f12'}
    c.draw_sprite(fronds, fpal, tx - 5, ty - 9)


def draw_kairo_glass_dome(c: PixelCanvas, cx: int, cy: int, r: int, interior_colors: list[str]) -> None:
    """
    Authentic Kairosoft transparent glass conservatory dome (exact Botanical Garden technique!).
    NO harsh black outline: pale steel-blue mullions (#6e95a8), bright white top-right specular glare,
    and colorful miniature greenery/flowers visible INSIDE through the glass panes!
    """
    for dy in range(-r, 3):
        for dx in range(-r, r + 1):
            dist2 = dx * dx + (dy * 1.12) ** 2
            if dist2 > r * r:
                continue
            # Rim outline (soft steel blue, NEVER black!)
            is_rim = dist2 >= (r - 1.15) ** 2 or dy == 2
            if is_rim:
                c.px(cx + dx, cy + dy, '#5d8499' if dx < 0 else '#7aa4b8')
                continue
            # Curved steel grid ribs (meridians + latitude rings)
            is_rib = (dx in (-r // 2, 0, r // 2)) or (dy in (-r // 2, 0))
            if is_rib:
                # Top-right sunlit ribs shine pure white-cyan!
                c.px(cx + dx, cy + dy, '#eefaff' if (dx >= 0 and dy < 0) else '#8ab4c7')
                continue
            # Bright specular highlight patch on top-right dome curve
            if 1 <= dx <= r - 2 and -r + 2 <= dy <= -2 and (dx + dy) % 2 == 0:
                c.px(cx + dx, cy + dy, '#ffffff')
                continue
            # Translucent cyan glass pane showing miniature plants & flowers INSIDE!
            if dy >= -2 and abs(dx) < r - 2:
                h = (dx * 7 + dy * 13) % 11
                if h < 4:
                    c.px(cx + dx, cy + dy, interior_colors[h % len(interior_colors)])
                elif h < 7:
                    c.px(cx + dx, cy + dy, '#c7ebf7')
                else:
                    c.px(cx + dx, cy + dy, '#9ed4e6')
            else:
                c.px(cx + dx, cy + dy, '#e3f7ff' if dx >= 0 else '#b8dfed')
