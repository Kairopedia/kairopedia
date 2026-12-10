"""
Generates Kairopedia's original Kairosoft-style 2:1 isometric pixel illustrations
into apps/web/public/pixel/ using the verified Kairosoft pixel-art grammar in engine.py.
"""

from __future__ import annotations
import os
from pathlib import Path
from PIL import Image

from engine import (
    PixelCanvas,
    build_kairo_char_v2,
    draw_kairo_exec_chair_v2,
    draw_kairo_gachapon_v2,
    draw_kairo_glass_dome,
    draw_kairo_open_desk_v2,
    draw_kairo_potted_plant_v2,
    draw_kairo_slanted_rack_v2,
    draw_kairo_vending_v2,
    draw_leafy_ficus,
    draw_sakura_cloud,
    draw_stone_plinth,
)

REPO_ROOT = Path(__file__).resolve().parents[2]
OUT_WEB = REPO_ROOT / 'apps/web/public/pixel'
OUT_WEB.mkdir(parents=True, exist_ok=True)


def draw_tiled_hip_roof(
    c: PixelCanvas,
    cx: int,
    base_cy: int,
    steps: int,
    base_ry: int,
    extra_rx: int = 2,
    ridge_half_len: int = 4,
    finials: bool = False,
    draw_ridge: bool = True,
) -> None:
    """
    Authentic Kairosoft Top-Right-lit (↗) hipped slate-teal tiled roof.
    - Front-Right slope (dx >= 0): BRIGHT sunlit slate-teal (#7899ad / #5e8094)
    - Front-Left slope  (dx < 0):  COOLER shaded slate      (#486478 / #364e61)
    - Smooth organic diagonal tile courses (NO harsh uniform checkerboard!)
    - Crisp upturned corner eaves & pale silver-white ridge beam.
    """
    for step in range(steps):
        ry = base_ry - step
        rx = ry * 2 + extra_rx
        cy = base_cy - step

        def roof_fn(x: int, y: int, dx: int, dy: int, st: int = step):
            # Bottom dark slate eave border line
            if st == 0 and dy >= 0:
                return '#1d2936'
            if draw_ridge and st == steps - 1:
                return '#e3edf5'
            # Diagonal curved tile courses (subtle 3-pixel wave ribs, NOT harsh 1px noise!)
            if dx >= 0:
                # SUNLIT Front-Right slope
                if (dx - st) % 3 == 0:
                    return '#82a3b8'
                return '#67899e' if (dx + st) % 4 != 0 else '#57778c'
            # SHADED Front-Left slope
            if (dx + st) % 3 == 0:
                return '#516d82'
            return '#3f596e' if (dx - st) % 4 != 0 else '#32485c'

        c.iso_diamond(cx, cy, rx, ry, roof_fn)

    # Upturned Kairosoft corner eave flares (left & right tips)
    left_tip_x = cx - (base_ry * 2 + extra_rx)
    right_tip_x = cx + (base_ry * 2 + extra_rx)
    c.px(left_tip_x - 1, base_cy - 1, '#516d82')
    c.px(left_tip_x - 2, base_cy - 1, '#1d2936')
    c.px(left_tip_x - 1, base_cy, '#1d2936')

    c.px(right_tip_x + 1, base_cy - 1, '#82a3b8')
    c.px(right_tip_x + 2, base_cy - 1, '#1d2936')
    c.px(right_tip_x + 1, base_cy, '#1d2936')

    # Pale silver-white ridge beam across crown (upper roof only)
    ridge_y = base_cy - (steps - 1)
    if draw_ridge:
        for k in range(-ridge_half_len, ridge_half_len + 1):
            px_x = cx + k
            px_y = ridge_y + abs(k) // 2
            c.px(px_x, px_y, '#edf4fa')
            c.px(px_x, px_y - 1, '#263545')

    if finials:
        # Twin miniature golden Kairosoft castle/archive crest finials
        lx, rx_f = cx - ridge_half_len, cx + ridge_half_len
        fy = ridge_y + ridge_half_len // 2 - 1
        c.px(lx, fy - 1, '#fff6b8'); c.px(lx, fy, '#ffd43b'); c.px(lx - 1, fy, '#8a4c08')
        c.px(rx_f, fy - 1, '#fff6b8'); c.px(rx_f, fy, '#ffd43b'); c.px(rx_f + 1, fy, '#8a4c08')


# === ILLUSTRATION 1: Kairopedia Grand Pixel Archive Island (88x78) ===
def build_wiki_island() -> PixelCanvas:
    c = PixelCanvas(88, 78)
    cx, cy = 44, 52
    rx, ry = 38, 19

    def island_ground(x: int, y: int, dx: int, dy: int):
        dist = abs(dx) + 2 * abs(dy)
        # Clean un-outlined perimeter stone sidewalk curb (Top-Right lit!)
        if dist >= rx - 5:
            if dx >= 0 and dy >= 0 and dist >= rx - 1:
                return '#e4e8ed'  # bright sunlit front-right curb bevel
            if dist == rx - 5:
                return '#c9cfd8' if dx >= 0 else '#aeb5bf'
            return '#d8dde4' if ((x + y * 2) % 6 == 0) else ('#cfd5dc' if dx >= 0 else '#bcc2ca')
        # Front-right warm stone walkway leading to archive entrance
        if abs(dx - 2 * dy - 4) <= 5 and dy >= 0:
            return '#efece4' if (x + y * 2) % 4 == 0 else ('#dedad0' if (x + y) % 3 else '#d0cbc0')
        # Tiny sparkling cyan courtyard reflecting pool on right side!
        if 10 <= dx <= 20 and -1 <= dy <= 4:
            pd = abs(dx - 15) + 2 * abs(dy - 1.5)
            if pd <= 5.5:
                if pd >= 4.2:
                    return '#dbe4eb'  # pale pool stone rim
                return '#c2f5ff' if (dx + dy) % 3 == 0 else '#7ce0ff'
        # Soft ambient occlusion shadow cast by the archive hall onto the back-left lawn
        if -18 <= dx <= 6 and -8 <= dy <= 6 and (dx + dy) < 2:
            return '#44a81b' if (x + y) % 4 else '#3b9617'
        # Vibrant organic Kairosoft sunlit lawn (gentle clusters, not noisy checkerboard!)
        if ((x // 2) * 5 + (y // 2) * 11) % 7 == 0:
            return '#8be836'
        return '#67cf24' if (x + y * 2) % 5 != 0 else '#55bc1d'

    draw_stone_plinth(c, cx, cy, rx, ry, thickness=6, top_fn=island_ground)

    # Delicate flowering garden border along front-left edge
    flowers = ['#ff5ca8', '#ffd93b', '#ff82bd', '#ffffff']
    for k in range(1, 10):
        fx = cx - rx + 7 + k * 2
        fy = cy + k - 1
        c.px(fx, fy - 1, '#30a61e'); c.px(fx + 1, fy - 1, '#5ecc26')
        c.px(fx, fy, '#1d7a16'); c.px(fx + 1, fy, '#2d9e1c')
        if k % 2 == 1:
            c.px(fx + 1, fy - 2, flowers[k % len(flowers)])

    # Background foliage behind complex (creates airy depth)
    draw_sakura_cloud(c, 22, 42, scale='md')
    draw_sakura_cloud(c, 64, 41, scale='sm')

    # Attached Side Glass Reading Conservatory Dome (right wing — transparent Kairosoft glass!)
    dome_plants = ['#4bc926', '#85eb38', '#238a18', '#ff6b94', '#ffd93b']
    draw_kairo_glass_dome(c, 61, 44, 7, dome_plants)

    # Main 2-Story Kairosoft Archive Hall (Top-Right lit: Front-Right pure white sunlit, Front-Left cool-shaded!)
    hall = PixelCanvas(88, 78)

    def w1_left(lx: int, dz: int, lw: int, zh: int):
        # SHADED Front-Left stucco facade with timber frame & glass library windows
        if dz == zh - 1:
            return '#767e8a'
        if dz <= 1:
            return '#adb8c7'  # deep eave cast shadow!
        if lx in (0, 1, lw - 2, lw - 1, lw // 2):
            return '#7a5436'
        if ((3 <= lx <= 7) or (11 <= lx <= 15)) and 3 <= dz <= 8:
            if lx in (3, 7, 11, 15) or dz in (3, 8):
                return '#4d321e'
            if dz == 5:
                return '#69452a'
            if dz in (6, 7):
                books = ['#e63f32', '#f5b82e', '#3896f0', '#48bd46']
                return books[lx % len(books)]
            return '#c2e8ff' if (lx + dz) % 4 == 0 else '#8dc7e8'
        return '#e2e8f0' if dz < zh - 2 else '#cfd7e3'

    def w1_right(rx_i: int, dz: int, rw: int, zh: int):
        # SUNLIT Front-Right pure bright plaster facade with warm wooden arch entrance!
        if dz == zh - 1:
            return '#959da8'
        if dz <= 1:
            return '#cad4e0'  # crisp eave cast shadow
        if rx_i in (0, 1, rw - 2, rw - 1):
            return '#9e6f47'
        # Cozy arched timber library entrance with golden warm interior glow
        if 5 <= rx_i <= 12 and 3 <= dz <= 9:
            if rx_i in (5, 12) or dz == 3:
                return '#59361e'
            if dz == 4 and rx_i in (6, 11):
                return '#784a2a'
            if 5 <= dz <= 7 and 7 <= rx_i <= 10:
                return '#fff2b8' if rx_i >= 9 else '#ffd96b'
            return '#9e683d' if rx_i != 9 else '#ffe066'
        # Sunlit side window
        if 2 <= rx_i <= 4 and 4 <= dz <= 7:
            if rx_i in (2, 4) or dz in (4, 7):
                return '#694326'
            return '#fff4c2' if dz == 5 else '#bfeaff'
        return '#ffffff' if dz < zh - 2 else '#eef2f7'

    hall.iso_box(39, 27, a=9, b=9, z_h=11, top_fn='#dce3eb', left_fn=w1_left, right_fn=w1_right, ridge_col='#ffffff')

    # Tier-1 Slate-Teal Collar Roof Skirt (Top-Right lit!)
    draw_tiled_hip_roof(hall, cx=39, base_cy=36, steps=4, base_ry=10, extra_rx=2, ridge_half_len=5, finials=False, draw_ridge=False)

    # 2nd Floor Reading Loft (set back symmetrically)
    def w2_left(lx: int, dz: int, lw: int, zh: int):
        if dz <= 1:
            return '#a3b0bf'
        if lx in (0, lw - 1):
            return '#755034'
        if 3 <= lx <= lw - 4 and 2 <= dz <= 5:
            if lx in (3, lw - 4) or dz in (2, 5):
                return '#4a2f1c'
            return '#ffe899' if (lx + dz) % 2 == 0 else '#94cff0'
        return '#e2e8f0'

    def w2_right(rx_i: int, dz: int, rw: int, zh: int):
        if dz <= 1:
            return '#c2cddb'
        if rx_i in (0, rw - 1):
            return '#996b43'
        if 3 <= rx_i <= rw - 4 and 2 <= dz <= 5:
            if rx_i in (3, rw - 4) or dz in (2, 5):
                return '#5e3c22'
            return '#fff4bd' if rx_i >= 5 else '#b8e8ff'
        return '#ffffff'

    hall.iso_box(39, 18, a=6, b=6, z_h=8, top_fn='#3c5569', left_fn=w2_left, right_fn=w2_right, ridge_col='#ffffff')

    # Tier-2 Upper Hipped Slate-Teal Roof with upturned corners & twin golden finials!
    draw_tiled_hip_roof(hall, cx=39, base_cy=24, steps=8, base_ry=8, extra_rx=2, ridge_half_len=4, finials=True)

    # Crisp sel-out ONLY on the archive building silhouette
    hall.sel_out_object(set(hall.grid.keys()), factor=0.38, min_rgb=(26, 32, 42))
    c.stamp(hall, 0, 0)

    # Outdoor Game-Dev-Story Wooden Bookshelf (Top-Right lit: Front-Right books face sunlit!)
    shelf = PixelCanvas(22, 22)
    def sh_left(lx: int, dz: int, lw: int, zh: int):
        return '#946638' if dz < zh - 1 else '#734d28'
    def sh_right(rx_i: int, dz: int, rw: int, zh: int):
        if rx_i in (0, rw - 1) or dz in (0, 4, zh - 1):
            return '#8c5e32'
        if dz in (1, 5):
            return '#452b17'
        spines = ['#e6392e', '#ffd43b', '#2e86f0', '#48bd46', '#ffffff', '#f58426', '#e04ca8']
        return spines[(rx_i + dz * 3) % len(spines)]
    shelf.iso_box(
        11, 3, a=5, b=2, z_h=8,
        top_fn='#f0cb95', left_fn=sh_left, right_fn=sh_right,
        ridge_col='#fae0b8', top_bevel_r='#fff0d4',
    )
    shelf.sel_out_object(set(shelf.grid.keys()), factor=0.40)
    c.stamp(shelf, 12, 40)

    # Foreground Un-Outlined Misty Sakura Cloud + Airy Leafy Courtyard Tree + Glowing Stone Lantern!
    draw_sakura_cloud(c, 28, 59, scale='sm')
    draw_leafy_ficus(c, 68, 55, pot=False)

    # Miniature Stone Garden Lantern beside entrance walkway
    lx, ly = 53, 54
    c.blend_px(lx, ly + 1, (20, 28, 36, 65)); c.blend_px(lx + 1, ly + 1, (20, 28, 36, 65))
    c.px(lx, ly, '#707882'); c.px(lx + 1, ly, '#969fa8')
    c.px(lx, ly - 1, '#8c949e'); c.px(lx + 1, ly - 1, '#b5bec7')
    c.px(lx, ly - 2, '#ffd954'); c.px(lx + 1, ly - 2, '#fff5b8')  # glowing paper core (right bright!)
    c.px(lx - 1, ly - 3, '#586069'); c.px(lx, ly - 3, '#8c949e'); c.px(lx + 1, ly - 3, '#cbd3db'); c.px(lx + 2, ly - 3, '#7a828c')
    c.px(lx, ly - 4, '#a8b0ba'); c.px(lx + 1, ly - 4, '#dfe6ed')

    return c


# === ILLUSTRATION 2: Stacked Isometric Encyclopedias + Magnifying Glass (48x42, Top-Right Lit!) ===
def build_combo_books() -> PixelCanvas:
    c = PixelCanvas(48, 42)
    c.iso_diamond(24, 33, 17, 8, (28, 38, 56, 36), blend=True)

    # Bottom Deep-Cobalt Volume (Front-Left shaded spine with gold bands, Front-Right sunlit cream pages!)
    b1 = PixelCanvas(48, 42)
    def b1_top(u, v, x, y):
        if v == 0:
            return '#7cc4ff'
        return '#3682e8' if (u + v) % 4 else '#2d74d6'
    def b1_left(lx, dz, lw, zh):
        # Shaded Front-Left book spine with gold clasps
        if lx in (4, 5, 13, 14) and 1 <= dz <= zh - 2:
            return '#ffe066' if lx in (5, 14) else '#d99916'
        return '#1e54a6' if dz < zh - 1 else '#153d7d'
    def b1_right(rx_i, dz, rw, zh):
        # Sunlit Front-Right cream paged edge with crimson silk bookmark ribbon!
        if dz == 0 or dz == zh - 1:
            return '#1e54a6'
        if rx_i in (6, 7) and dz >= 2:
            return '#ff5247' if rx_i == 7 else '#c9221c'
        return '#ffffff' if dz % 2 == 1 else '#e8dbc4'
    b1.iso_box(
        24, 15, a=8, b=9, z_h=6,
        top_fn=b1_top, left_fn=b1_left, right_fn=b1_right,
        ridge_col='#8ccaff', top_bevel_r='#bfe3ff',
    )
    b1.sel_out_object(set(b1.grid.keys()), factor=0.35)
    c.stamp(b1, 0, 0)

    # Top Honey-Amber Encyclopedia Volume (offset slightly for natural desk pile look)
    b2 = PixelCanvas(48, 42)
    def b2_top(u, v, x, y):
        if 2 <= u <= 4 and 2 <= v <= 5:
            if u == 3 and v in (3, 4):
                return '#fffbe0'
            return '#ffc638'
        if u == 0 or v == 0:
            return '#ffe694'
        return '#f59c24'
    def b2_left(lx, dz, lw, zh):
        # Shaded cream page edges on left
        if dz == 0 or dz == zh - 1:
            return '#9e4c07'
        return '#f5ebd6' if dz % 2 == 1 else '#d9c8ab'
    def b2_right(rx_i, dz, rw, zh):
        # Sunlit warm honey book spine on right with golden bands!
        if rx_i in (3, 10) and 1 <= dz <= zh - 2:
            return '#fff099'
        return '#eb8a1a' if dz < zh - 1 else '#bf660c'
    b2.iso_box(
        22, 7, a=7, b=8, z_h=5,
        top_fn=b2_top, left_fn=b2_left, right_fn=b2_right,
        ridge_col='#ffeb9e', top_bevel_r='#fff4c4',
    )
    b2.sel_out_object(set(b2.grid.keys()), factor=0.35)
    c.stamp(b2, 0, 0)

    # Crisp floating pixel diamond sparkles
    star = [
        '..y..',
        '.yWy.',
        'yWWWy',
        '.yWy.',
        '..y..',
    ]
    c.draw_sprite(star, {'.': None, 'y': '#f5a623', 'W': '#fffef2'}, 36, 4)
    c.px(9, 10, '#f5a623'); c.px(10, 10, '#fffef2'); c.px(9, 9, '#fffef2')
    return c


# === ILLUSTRATION 3: Game-Dev-Story Executive Guide Writer Workstation (72x56, Engine v2!) ===
def build_dev_desk() -> PixelCanvas:
    """
    Rebuilt with Engine v2's verified 1:1 GDS Executive Workstation primitives:
    - True 3D tufted executive swivel chair behind writer's right back.
    - Plump 13x23-proportion Kairopedia Guide Writer (sage-green cardigan + white collar
      + warm honey-amber tie) sitting seamlessly behind the wide oak desk facing ↙.
    - True wide open-knee oak desk (a=7 x b=16) with 1px cream bevel, dark underside crease,
      recessed shadowed knee cavity, vibrant green mat & angled workstation keyboard console.
    - Lush potted plant grounded behind the upper-left corner of the desk.
    """
    c = PixelCanvas(72, 56)

    # 1) Lush potted plant grounded neatly behind upper-left of the executive desk
    draw_kairo_potted_plant_v2(c, cx=12, cy=28)

    # 2) True 3D tufted executive chair behind writer's right back
    draw_kairo_exec_chair_v2(c, ox=45, oy=14, facing='left')

    # 3) Original Kairopedia Guide Writer tucked seamlessly behind the green desk mat!
    writer = build_kairo_char_v2(
        facing='left',
        hair=('#211c26', '#3e3a4f', '#5d5975', '#8e8aad'),
        hairstyle='neat_exec',
        seated=True,
        outfit={
            'J': '#3d9e60',  # cozy sage-green knit jacket
            'j': '#247040',
            'l': '#68c98a',
            'U': '#ffffff',  # crisp white shirt collar
            'u': '#d9e0eb',
            'T': '#eb9626',  # Kairopedia warm honey-amber tie!
            'P': '#3c4354',
            'p': '#242936',
            'K': '#36383d',
            'k': '#1f2124',
        },
    )
    c.stamp(writer, ox=34, oy=8)

    # 4) Wide open-knee oak executive desk + green mat + sleek angled keyboard console!
    draw_kairo_open_desk_v2(c, ox=24, oy=16, a=7, b=16, z_h=12, with_console=True)
    return c


# === ILLUSTRATION 4: Newsstand Kiosk + Kairopedia Librarian (76x52, Engine v2!) ===
def build_news_stand() -> PixelCanvas:
    """
    Rebuilt with Engine v2's verified 1:1 Cafe Corner primitives:
    - Sparkling red gachapon with soft steel-blue glass globe & colorful capsule clusters
    - Lush potted ficus plant with vertical ceramic highlight
    - True 3-tier stair-stepped oak magazine rack with colorful tilted covers
    - Plump adorable standing Kairopedia Wiki Librarian (warm chestnut twin-tuft hair +
      honey-amber headband + warm cardigan & white apron skirt) on shared floor plane!
    """
    c = PixelCanvas(78, 52)
    c.iso_diamond(39, 41, 32, 10, (34, 28, 24, 30), blend=True)

    draw_kairo_gachapon_v2(c, cx=13, cy=38)
    draw_kairo_potted_plant_v2(c, cx=26, cy=41)
    draw_kairo_slanted_rack_v2(c, ox=45, oy=24)

    librarian = build_kairo_char_v2(
        facing='right',
        hair=('#29140c', '#5e3119', '#91522e', '#c48154'),
        hairstyle='headband_tufts',
        body_style='apron',
        accessory_pal={'A': '#f29f29', 'a': '#c47110'},  # Kairopedia honey-amber headband!
        outfit={
            'J': '#4f5563',  # editorial slate-navy vest
            'j': '#323742',
            'l': '#6d7587',
            'U': '#fffbf2',  # crisp warm-white apron skirt
            'u': '#e3dac8',
            'T': '#eb8524',  # honey-amber bow ribbon
            'P': '#383e4a',
            'p': '#22262e',
            'K': '#7d5034',  # warm brown loafers
            'k': '#472a18',
        },
        floor_shadow=True,
    )
    c.stamp(librarian, ox=59, oy=20)
    return c


# === ILLUSTRATION 5: Kairosoft Game Corner (Cobalt Vending + Explorer + Plant, 64x48, Engine v2!) ===
def build_game_corner() -> PixelCanvas:
    """
    Rebuilt with Engine v2's verified 1:1 HSS2 Vending Machine + Burger/Camp Chibi Explorer:
    - Cobalt vending machine with 2:1 sloped neon-lime header & dark-interior vivid cans
    - Plump adorable Kairopedia Explorer (rounded hair, cobalt open jacket, cream tee, sneakers)
    - Lush potted plant grounded tightly on the exact same floor plane!
    """
    c = PixelCanvas(64, 48)
    c.iso_diamond(32, 38, 25, 9, (26, 32, 44, 30), blend=True)

    draw_kairo_vending_v2(c, ox=16, oy=8, scheme='cobalt')
    draw_kairo_potted_plant_v2(c, cx=52, cy=39)

    explorer = build_kairo_char_v2(
        facing='right',
        hair=('#211410', '#4a2a19', '#7d492c', '#b0724c'),
        hairstyle='rounded',
        body_style='jacket',
        outfit={
            'J': '#2678e0',  # vibrant cobalt jacket
            'j': '#1652a8',
            'l': '#59a6ff',
            'U': '#fff7db',  # warm cream tee
            'u': '#e6d39c',
            'T': '#e83a48',
            'P': '#3a404d',
            'p': '#232730',
            'K': '#e8e2d8',
            'k': '#998975',
        },
        floor_shadow=True,
    )
    c.stamp(explorer, ox=29, oy=18)
    return c


def main() -> None:
    assets = [
        ('kairo-wiki-island', build_wiki_island(), 4),
        ('kairo-combo-books', build_combo_books(), 4),
        ('kairo-dev-desk', build_dev_desk(), 4),
        ('kairo-news-stand', build_news_stand(), 4),
        ('kairo-game-corner', build_game_corner(), 4),
    ]

    previews: list[Image.Image] = []
    for name, canvas, scale in assets:
        out_path = OUT_WEB / f'{name}.png'
        img_t = canvas.to_image(scale=scale, bg=(0, 0, 0, 0))
        img_t.save(out_path)
        previews.append(canvas.to_image(scale=scale, bg=(255, 255, 255, 255)))
        print(f'wrote {out_path.relative_to(REPO_ROOT)} ({canvas.w}x{canvas.h} -> {img_t.size[0]}x{img_t.size[1]})')

    # Save combined review sheet to scratch folder if it exists
    scratch_out = Path('/Users/xat/.gemini/antigravity/brain/87acc832-8ea8-436c-954b-e4bb40d67440/scratch/ref/study/kairopedia_master_v5.png')
    if scratch_out.parent.exists():
        pad = 18
        total_w = sum(im.width for im in previews) + pad * (len(previews) + 1)
        max_h = max(im.height for im in previews) + pad * 2
        sheet = Image.new('RGBA', (total_w, max_h), (255, 255, 255, 255))
        x = pad
        for im in previews:
            sheet.paste(im, (x, (max_h - im.height) // 2))
            x += im.width + pad
        sheet.save(scratch_out)
        print(f'wrote preview sheet {scratch_out} ({sheet.size[0]}x{sheet.size[1]})')


if __name__ == '__main__':
    main()
