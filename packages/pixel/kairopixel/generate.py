"""
Generates Kairopedia's original Kairosoft-style 2:1 isometric pixel illustrations
into apps/web/public/pixel/ using the verified Kairosoft pixel-art grammar in engine.py.
"""

from __future__ import annotations
from pathlib import Path

from .character import HAIR
from .parts import OUTLINE, Head
from . import island
from .engine import PixelCanvas
from .scene import (
    IsoScene,
    prop_character,
    prop_gachapon,
    prop_potted_plant,
    prop_slanted_rack,
    prop_vending,
    prop_workstation,
)

REPO_ROOT = Path(__file__).resolve().parents[3]
OUT_WEB = REPO_ROOT / 'apps/web/public/pixel'
OUT_WEB.mkdir(parents=True, exist_ok=True)


# === ILLUSTRATION 1: Kairopedia archive island (88x78), drawn in island.py ===
def build_wiki_island() -> PixelCanvas:
    return island.build()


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


# Scene illustrations share one canvas size so pages can show them at an integer scale.
SCENE_W, SCENE_H = 96, 64

# Kairopedia's own cast: original parts (character.py, drawn from the surveyed rules, not
# transcribed from a Kairosoft sprite) in house colours.
SAGE = {'l': '#5bb379', 'm': '#3d9e60', 'd': '#247040'}
SLATE = {'l': '#616c8b', 'm': '#4f5a78', 'd': '#343c55'}
AMBER = {'l': '#ffd070', 'm': '#f2a52e', 'd': '#b86a12'}

GUIDE_WRITER = {
    # Black side part, sage blazer with an amber tie.
    'head': 'side-part',
    'body': 'blazer',
    'head_colors': HAIR['ink'],
    'body_colors': SAGE | {'T': '#f29f29', 't': '#b0601a'},
}
LIBRARIAN = {
    # Chestnut ponytail with an amber tie, slate cardigan over a white shirt with an amber bow, slate skirt.
    'head': 'ponytail',
    'body': 'cardigan',
    'legs': 'skirt-socks',
    'head_colors': HAIR['chestnut'] | {'r': '#f7b23b'},
    'body_colors': SLATE | {'T': '#f29f29', 't': '#b0601a'},
    'legs_colors': {'D': SLATE['l'], 'd': SLATE['m']},
}
EXPLORER = {
    # Tousled chestnut hair, amber hoodie with cream drawstrings, navy trousers.
    'head': 'tousled',
    'body': 'hoodie',
    'legs': 'chinos-sneakers',
    'head_colors': HAIR['chestnut'],
    'body_colors': AMBER | {'T': '#fff6e0', 't': '#cdbf9c'},
    'legs_colors': {'q': '#27304a', 'Q': '#3d4a6e'},
    'pose': 'wave',
}


# === ILLUSTRATION 3: Game-Dev-Story Executive Guide Writer Workstation (IsoScene, office floor) ===
def build_dev_desk() -> PixelCanvas:
    """
    Guide writer at the GDS workstation on a 3x2 office floor, a potted plant against the near end
    of the table. Behind the table or the monitor the plant cannot be seen; out on the floor's
    corner it stood alone.
    """
    scene = IsoScene(SCENE_W, SCENE_H, cols=3, rows=2, floor='office')
    scene.place(prop_potted_plant(), u=0.375, v=1.5)
    scene.place(prop_workstation(**GUIDE_WRITER), u=1.25, v=1.0)
    return scene.render()


# === ILLUSTRATION 4: Newsstand corner + Kairopedia librarian (IsoScene, cafe plank floor) ===
def build_news_stand() -> PixelCanvas:
    """
    Capsule machine, potted plant and 3-tier magazine rack in a row along the back, the librarian on
    the open floor in front. The plant stands where one is put in a room: in the gap between two
    pieces, against the end of the rack.
    """
    scene = IsoScene(SCENE_W, SCENE_H, cols=3, rows=2, floor='wood')
    scene.place(prop_gachapon(), u=0.625, v=0.375)
    scene.place(prop_potted_plant(), u=1.5, v=0.625)
    scene.place(prop_slanted_rack(), u=2.5, v=0.75)
    scene.place(prop_character(**LIBRARIAN, facing='left'), u=0.625, v=1.625)
    return scene.render()


# === ILLUSTRATION 5: Game corner (cobalt vending machine + explorer + plant, IsoScene, pavement) ===
def build_game_corner() -> PixelCanvas:
    """
    Cobalt vending machine at the back with a potted plant against its side, the Kairopedia explorer
    on the open floor in front of it, clear of its door.
    """
    scene = IsoScene(SCENE_W, SCENE_H, cols=3, rows=2, floor='stone')
    scene.place(prop_vending('cobalt'), u=1.125, v=0.75)
    scene.place(prop_potted_plant(), u=2.0, v=0.5)
    scene.place(prop_character(**EXPLORER, facing='right'), u=0.875, v=1.625)
    return scene.render()


def build_logo(style=LIBRARIAN['head'], colors=LIBRARIAN['head_colors']) -> PixelCanvas:
    """Close the chin where the collar would be. Long hair can extend below it."""
    head = Head(style, colors).cell('front').pixels
    x0, y0 = min(x for x, _ in head), min(y for _, y in head)
    c = PixelCanvas(max(x for x, _ in head) - x0 + 1, max(0, max(y for _, y in head)) - y0 + 1)
    for (x, y), colour in head.items():
        c.px(x - x0, y - y0, colour)
    for x in range(-3, 2):
        if (x, 0) not in head:
            c.px(x - x0, -y0, OUTLINE)
    return c


def main() -> None:
    assets = [
        ('kairo-logo', build_logo(), 4),
        ('kairo-wiki-island', build_wiki_island(), 4),
        ('kairo-combo-books', build_combo_books(), 4),
        ('kairo-dev-desk', build_dev_desk(), 4),
        ('kairo-news-stand', build_news_stand(), 4),
        ('kairo-game-corner', build_game_corner(), 4),
    ]

    for name, canvas, scale in assets:
        out_path = OUT_WEB / f'{name}.png'
        img_t = canvas.to_image(scale=scale, bg=(0, 0, 0, 0))
        img_t.save(out_path)
        print(f'wrote {out_path.relative_to(REPO_ROOT)} ({canvas.w}x{canvas.h} -> {img_t.size[0]}x{img_t.size[1]})')


if __name__ == '__main__':
    main()
