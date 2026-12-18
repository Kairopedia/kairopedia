"""A pixel canvas and the colour parsing the figure maker draws with."""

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
