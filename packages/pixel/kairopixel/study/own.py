"""
How the site's hand-placed pieces (pieces.py: a capsule machine, a magazine rack, a potted plant) were read off
Pocket Academy 3, beside the game's own and beside what the site drew before.

study/edits.py only ever made near relatives of the game's own pieces. These are for the site's
news stand: two subjects the game lacks and one it has. The drawings themselves are in pieces.py,
with the rules a piece has to pass; the site's scenes use them (scene.py, generate.py). "The
site's" below is what the site drew before them, after Cafe Master Story, kept in engine.py.

Three things hold for all of them, and each was got wrong once:

  from above  The game looks down on everything at a slant, so a piece shows its tops: a round
              rim is an ellipse, its near edge lower than its ends; a round foot has a top
              surface and a curved floor edge. Drawn level from the front (a flat rim, a flat
              bottom) a piece seems to float over the floor.
  on a floor  A colour is chosen against the floor the piece will stand on, not against the page.
              On a warm floor the game edges a piece darkly where it meets the floor (the table
              game's 4a1919, the stools' near-black legs) and keeps its faces darker or lighter
              than the floor. The rack was first drawn in the library table's woods, read on a
              blue floor: on the site's orange one its right face was the floor's own colour.
              The pictures here are therefore shown on the site's floor colour.
  shadow      Under a solid piece the game darkens the floor for a row along the lower edge
              (to 0.62 of its colour under both of its potted plants), less at the two ends and
              in a second row (0.8). No black, no blob.

The capsule machine. Its shape is the site's, after Cafe Master Story: dome cap, glass globe, body
with a coin plate and a slot, flared foot, 14 by 27. An earlier attempt drew it as an isometric
box because the game's own machines are boxes; it had stopped looking like a capsule machine.
Keep the subject's shape; borrow the way it is drawn.

  round     The game's round things (the globe on the geography desk, the museum's bust and
            trophy): two or three cells of a pale tint of the local colour inside the upper-left
            edge, never white, never a ring; the outline the local colour darkened. A round body
            is banded down its length (the drinking room's bin).
  ellipses  The cap's rim, the collar under the globe and the top of the foot, as on the bin's lid
            and the globe's stand.
  reds      The vending machine's; the lit edge of the game room's red sign (ffacb3) as the
            dome's shine; the table game's dark red along the floor.
  glass     Two flat pale cyans split on a diagonal, as on the crane machine's window. Its edge
            is the museum glass case's dark slate: the crane machine's pale edge sits inside a
            frame, and round a free-standing globe it vanished against the page.
  capsules  The cabinets' and the globe's colours, four by four cells with the corners cut and
            three tones each, overlapping, so the pile reads as balls and not as a grid.

The magazine rack. Its outline is the site's, cell for cell: three stepped tiers, 26 by 24,
magazines lying on each. It was an isometric box already.

  wood      The shop shelf's dark red-brown woods, lips lightest, the right face a tone down, the
            left face darker, and the globe stand's near-black browns as creases and outline.
  paper     The shop shelf's cream, never pure white, and the library table's paper edge between
            one magazine and the next.
  covers    The shop shelf's goods: a short block of one hue in two tones on cream. So a magazine
            is a cream cover with a block of colour at its head, three to a tier.

The potted plant. The game has potted plants, and the site's old one (a tuft of spikes on a squat
dark pot, drawn level) is not worth keeping: this one is built the way the game room's is, with
its own arrangement of leaves.

  leaves    Each leaf a light cell or two edged in dark green, so the crown is leaves and not a
            speckled ball; the darkest green wherever one leaf lies under another.
  pot       Seen from above: a row of soil the width of the mouth, then a narrower row of soil
            between the two ends of the wall, then the wall from a shaded left to a lit right,
            then a rounded underside a cell narrower at each end.

  versus    Two sheets for a reviewer who is not told which is which: the game's pieces as
            reference, then a piece here and the site's present one as candidates A and B, in
            both orders. It told an earlier machine and an earlier plant from the site's, and
            could not tell the racks apart. It also passed pieces that were wrong in ways it does
            not look for: drawn level, and edged too faintly for the floor. A person saw those.

Usage:
    python3 -m kairopixel.study.own             each piece beside the former one and the game's on the site's floor colour, and the news stand before and now
    python3 -m kairopixel.study.own --versus    the reviewer sheets, two a piece
"""

from __future__ import annotations
import argparse

from PIL import Image, ImageDraw

from .. import generate
from ..engine import PixelCanvas, draw_kairo_gachapon_v2, draw_kairo_potted_plant_v2, draw_kairo_slanted_rack_v2
from ..pieces import Piece, capsule_machine, magazine_rack, potted_plant
from ..scene import IsoScene, Prop, prop_character
from . import kairo_assets as ka
from .edits import sprite
from .native_grid import CACHE

PAPER = (0xD8, 0x90, 0x48, 255)     # the site's wood floor: pieces are judged on what they will stand on

# What the site drew before, kept in engine.py for this comparison: (draw, canvas size, where, floor anchor, floor point).
FORMER = {
    'machine': (draw_kairo_gachapon_v2, (18, 34), {'cx': 8, 'cy': 30}, (8, 28), (0.5, 0.25)),
    'rack': (draw_kairo_slanted_rack_v2, (44, 40), {'ox': 24, 'oy': 2}, (26, 20), (2.25, 0.875)),
    'plant': (draw_kairo_potted_plant_v2, (16, 20), {'cx': 7, 'cy': 16}, (7, 14), (1.875, 1.75)),
}


def former_prop(name: str) -> Prop:
    draw, size, at, anchor, _ = FORMER[name]
    canvas = PixelCanvas(*size)
    draw(canvas, **at)
    return Prop(canvas, anchor)


def former(name: str) -> Piece:
    """A piece the site drew before, without its floor shadow, moved to the corner."""
    cells = {q: tuple(c) for q, c in former_prop(name).sprite.grid.items() if c[3] > 100}
    x0, y0 = min(x for x, _ in cells), min(y for _, y in cells)
    return {(x - x0, y - y0): c for (x, y), c in cells.items()}


def cut(room: str, x0: int, y0: int, x1: int, y1: int) -> Piece:
    """Part of a room the game draws as one picture.

    The crop is a window into the room, so its edges are drawn as a one-cell frame: without it the
    wall and the floor look sliced off at the right and the bottom, as if the machine were cut.
    """
    piece = {(x - x0 + 1, y - y0 + 1): c for (x, y), c in sprite(room, 0).items() if x0 <= x < x1 and y0 <= y < y1}
    w, h = x1 - x0, y1 - y0
    frame = (0x4A, 0x3B, 0x2E, 0xFF)
    for x in range(w + 2):
        piece[x, 0] = piece[x, h + 1] = frame
    for y in range(h + 2):
        piece[0, y] = piece[w + 1, y] = frame
    return piece


def references() -> list[Piece]:
    """The game's pieces the capsule machine borrows its drawing from."""
    return [sprite('geography', 1), sprite('museum', 2), sprite('museum', 1), sprite('museum', 3),
            cut('vending', 36, 7, 54, 34), cut('game', 38, 5, 86, 34)]


def rack_references() -> list[Piece]:
    """The game's pieces the magazine rack borrows its drawing from."""
    return [sprite('library', 1), cut('library', 6, 14, 46, 50), sprite('shop24h', 1), sprite('student_council', 3)]


def plant_references() -> list[Piece]:
    """The game's two potted plants."""
    return [cut('game', 1, 28, 15, 52), cut('library', 70, 16, 86, 36)]


def picture(piece: Piece, scale: int) -> Image.Image:
    w, h = max(x for x, _ in piece) + 5, max(y for _, y in piece) + 5
    cells = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    for (x, y), c in piece.items():
        cells.putpixel((x + 2, y + 2), c)
    out = Image.new('RGBA', (w, h), PAPER)
    out.alpha_composite(cells)
    return out.resize((w * scale, h * scale), Image.NEAREST)


def strip(pieces: list[Piece], scale: int) -> Image.Image:
    pictures = [picture(p, scale) for p in pieces]
    out = Image.new('RGB', (sum(p.width for p in pictures) + 8 * len(pictures), max(p.height for p in pictures)), PAPER[:3])
    x = 0
    for p in pictures:
        out.paste(p, (x, out.height - p.height))
        x += p.width + 8
    return out


def scene() -> Image.Image:
    """The news stand as the site drew it before, and as generate.py builds it now."""
    before = IsoScene(generate.SCENE_W, generate.SCENE_H, cols=3, rows=2, floor='wood')
    for name in FORMER:
        before.place(former_prop(name), *FORMER[name][4])
    before.place(prop_character(**generate.LIBRARIAN, facing='left'), 0.625, 1.625)
    first = before.render().to_image(scale=4)
    out = Image.new('RGBA', (first.width * 2 + 40, first.height), (255, 255, 255, 255))
    out.alpha_composite(first)
    out.alpha_composite(generate.build_news_stand().to_image(scale=4), (first.width + 40, 0))
    return out.convert('RGB')


def versus(first: Piece, second: Piece, beside: list[Piece], scale: int = 8) -> Image.Image:
    above = strip(beside, scale)
    below = [picture(first, scale), picture(second, scale)]
    out = Image.new('RGB', (above.width, above.height + max(p.height for p in below) + 70), PAPER[:3])
    pen = ImageDraw.Draw(out)
    pen.text((6, 4), 'REFERENCE: sprites from the game', fill=(30, 20, 10))
    out.paste(above, (0, 20))
    x = 40
    for label, p in zip('AB', below):
        pen.text((x, above.height + 26), f'CANDIDATE {label}', fill=(30, 20, 10))
        out.paste(p, (x, above.height + 44))
        x += p.width + 120
    return out


def brightness(colour: tuple[int, ...]) -> float:
    return 0.299 * colour[0] + 0.587 * colour[1] + 0.114 * colour[2]


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--versus', action='store_true')
    args = parser.parse_args()
    if not ka.ASSETS.exists():
        raise SystemExit(f'no sprite files at {ka.ASSETS}; see kairo_assets.py')
    folder = CACHE / '_assets'
    pieces = (
        ('capsule', 'capsule machine', capsule_machine(), former('machine'), references(),
         (('vending', 0), ('game', 0), ('museum', 1), ('museum', 3), ('geography', 1))),
        ('rack', 'magazine rack', magazine_rack(), former('rack'), rack_references(),
         (('shop', 0), ('shop24h', 1), ('library', 1), ('geography', 1))),
        ('plant', 'potted plant', potted_plant(), former('plant'), plant_references(),
         (('game', 0),)),
    )
    for tag, name, ours, site, beside, rooms in pieces:
        if args.versus:
            versus(ours, site, beside).save(folder / f'own-versus-{tag}-1.png')
            versus(site, ours, beside).save(folder / f'own-versus-{tag}-2.png')
            print(f'{folder}/own-versus-{tag}-1.png (A is ours) and own-versus-{tag}-2.png (B is ours)')
            continue
        game = {c[:3] for room, n in rooms for c in sprite(room, n).values()}
        used, theirs = {c[:3] for c in ours.values()}, {c[:3] for c in site.values()}
        on = ', '.join(sorted({room for room, _ in rooms}))
        print(f'{name}: {len(ours)} cells, {len(used)} colours, {len(used & game)} of them on the game\'s pieces ({on}); '
              f'the former one has {len(theirs)} colours, {len(theirs & game)} of them there')
        both = set(site) & set(ours)
        print(f'  against the former one: {len(both)} cells in the same place, {len(set(site) ^ set(ours))} differing, '
              f'{sum(site[q][:3] == ours[q][:3] for q in both)} of the {len(both)} the same colour')
        print(f'  darkest colour: ours {min(map(brightness, used)):.0f}, the former {min(map(brightness, theirs)):.0f}; '
              f'pure white cells: ours {sum(c[:3] == (255, 255, 255) for c in ours.values())}, '
              f'the former {sum(c[:3] == (255, 255, 255) for c in site.values())}')
        strip([site, ours] + beside, 8).save(folder / f'own-{tag}.png')
        print(f'  {folder}/own-{tag}.png: the former one, ours, and the game\'s pieces it borrows from')
    if not args.versus:
        scene().save(folder / 'own-scene.png')
        print(f'{folder}/own-scene.png: the news stand as it was, and as generate.py builds it now')


if __name__ == '__main__':
    main()
