"""
Reader for the sprite files of a Kairosoft game, to study how the originals put a figure and a
room together. It reads; it copies nothing into the site's illustrations.

The files are not in the repository. Unpacked from your own copy of Pocket Academy 3, they go
to .ref-cache/_assets/pocket-academy-3/ (ignored by git): body/ holds the figures, chip/ the
rooms and furniture. What they show is written up in docs/pixel-art-study.md, section 2.12.

Three kinds of file describe a drawing. All numbers are big-endian.

  NAME.png  a sheet, trimmed: every cell is cut down to its drawn pixels and packed.
  NAME.opt  where the cells of the logical sheet lie in the trimmed PNG:
              u8 cell width, u8 cell height, u8 columns, u8 rows, then per cell
              u8 flag (0: the cell is empty and ends here),
              i16 ref (-1: own pixels; else the index of a cell with the same pixels),
              and for own pixels 6 x u16: x, y in the cell, x, y in the PNG, width, height.
  CLIP.seb  an animation:
              u16 layers, u16 ticks, then per layer
              u16 keyframes, u16 the layer's own ticks, and per keyframe 20 bytes:
              u16 tick, i16 image, u16 x, y, width, height on the image's logical sheet,
              i16 x, y of that rectangle from the clip's origin, u16 mirrored, u16 (always 0);
              then a chunk (u32 length, 'RECT', u16 count) with one i16 x, y, width, height
              per tick: the bounds of the drawing from the origin.

img.inf numbers the images a clip refers to and seb.inf lists the clips, ',u' marking those
the game also plays mirrored. Layers are drawn in file order.

Read from the data, not from any documentation, so three points are inferences:
  - A keyframe holds until the layer's next one. Most layers have a keyframe on every tick;
    the others (club_art: ticks 0, 2, 3, 5, ...) would blink otherwise.
  - In body/ clips, images 0 and 1 both stand for the figure's own body sheet and 100 for
    its face sheet. `check` confirms this on figures found in screenshots; why there are
    two numbers for the body is not known.
  - Image -1 draws nothing. Image -9 is a bar one or two rows tall and as wide as the
    furniture piece that follows it; what the game does with it is not known, and it is
    not drawn here.

Usage:
    python3 -m kairopixel.study.kairo_assets summary
    python3 -m kairopixel.study.kairo_assets clips [--dir body] [--body body00] [--face face_man00] CLIP...
    python3 -m kairopixel.study.kairo_assets check
"""

from __future__ import annotations
import argparse
import struct
from collections import Counter
from dataclasses import dataclass
from pathlib import Path
from PIL import Image, ImageDraw

from .native_grid import CACHE, load_native

ASSETS = CACHE / '_assets' / 'pocket-academy-3'
OWN_BODY, OWN_FACE = (0, 1), 100
PAPER = (196, 160, 116, 255)


@dataclass(frozen=True)
class Key:
    tick: int
    image: int
    source: tuple[int, int, int, int]  # x, y, width, height on the logical sheet
    at: tuple[int, int]                # the rectangle's top left corner, from the clip's origin
    mirrored: bool


@dataclass(frozen=True)
class Clip:
    ticks: int
    layers: tuple[tuple[Key, ...], ...]
    rects: tuple[tuple[int, int, int, int], ...]  # per tick: x, y, width, height from the origin

    def frame(self, tick: int) -> list[Key]:
        """The keyframes showing at `tick`, in drawing order."""
        showing = []
        for layer in self.layers:
            held = [key for key in layer if key.tick <= tick % self.ticks]
            if held:
                showing.append(max(held, key=lambda key: key.tick))
        return showing


def read_opt(path: Path) -> tuple[int, int, int, int, list[tuple[int, ...] | None]]:
    """Cell width, cell height, columns, rows and, per cell, None or (x, y, png x, png y, w, h)."""
    data = path.read_bytes()
    cell_w, cell_h, cols, rows = data[:4]
    at = 4
    cells: list = []
    for _ in range(cols * rows):
        flag = data[at]
        at += 1
        if not flag:
            cells.append(None)
            continue
        ref = struct.unpack_from('>h', data, at)[0]
        at += 2
        if ref == -1:
            cells.append(struct.unpack_from('>6H', data, at))
            at += 12
        else:
            cells.append(ref)
    if at != len(data):
        raise ValueError(f'{path.name}: read {at} of {len(data)} bytes')
    return cell_w, cell_h, cols, rows, [cells[c] if isinstance(c, int) else c for c in cells]


def read_sheet(folder: str, name: str) -> Image.Image:
    """The logical sheet of an image: every cell back in its place."""
    png = Image.open(ASSETS / folder / f'{name}.png').convert('RGBA')
    opt = ASSETS / folder / f'{name}.opt'
    if not opt.exists():
        return png
    cell_w, cell_h, cols, rows, cells = read_opt(opt)
    sheet = Image.new('RGBA', (cell_w * cols, cell_h * rows), (0, 0, 0, 0))
    for n, cell in enumerate(cells):
        if cell:
            x, y, sx, sy, w, h = cell
            sheet.alpha_composite(png.crop((sx, sy, sx + w, sy + h)), ((n % cols) * cell_w + x, (n // cols) * cell_h + y))
    return sheet


def read_clip(folder: str, name: str) -> Clip:
    data = (ASSETS / folder / f'{name}.seb').read_bytes()
    n_layers, ticks = struct.unpack_from('>2H', data, 0)
    at = 4
    layers = []
    for _ in range(n_layers):
        count = struct.unpack_from('>H', data, at)[0]
        at += 4
        keys = []
        for _ in range(count):
            tick, image, sx, sy, w, h, dx, dy, mirrored, _ = struct.unpack_from('>Hh4H2h2H', data, at)
            keys.append(Key(tick, image, (sx, sy, w, h), (dx, dy), bool(mirrored)))
            at += 20
        layers.append(tuple(keys))
    rects: tuple = ()
    if data[at + 4:at + 8] == b'RECT':
        count = struct.unpack_from('>H', data, at + 8)[0]
        rects = tuple(struct.unpack_from('>4h', data, at + 10 + 8 * n) for n in range(count))
    return Clip(ticks, tuple(layers), rects)


def read_list(folder: str, name: str) -> dict[int, tuple[str, bool]]:
    """img.inf or seb.inf: number -> (file stem, has a flag after the comma such as ',u')."""
    entries = {}
    for line in (ASSETS / folder / name).read_bytes().decode('utf-8-sig').splitlines():
        number, _, rest = line.partition('\t')
        if rest:
            stem, _, flag = rest.partition(',')
            entries[int(number)] = (stem.rsplit('.', 1)[0], flag == 'u')
    return entries


class Figures:
    """Draws clip frames. In body/ a figure is a body sheet and a face sheet (see the module text)."""

    def __init__(self, folder: str = 'body', body: str | None = None, face: str | None = None) -> None:
        self.folder, self.body, self.face = folder, body, face
        self.images = read_list(folder, 'img.inf')
        self._sheets: dict[str, Image.Image] = {}

    def _sheet(self, image: int) -> Image.Image | None:
        if self.folder == 'body' and image in OWN_BODY:
            name = self.body
        elif self.folder == 'body' and image == OWN_FACE:
            name = self.face
        else:
            name = self.images.get(image, (None, False))[0]
        if name is None or not (ASSETS / self.folder / f'{name}.png').exists():
            return None
        if name not in self._sheets:
            self._sheets[name] = read_sheet(self.folder, name)
        return self._sheets[name]

    def draw(self, clip: Clip, tick: int, size: tuple[int, int], origin: tuple[int, int]) -> Image.Image:
        """One tick of `clip` on a transparent canvas, the clip's origin at pixel `origin`."""
        canvas = Image.new('RGBA', size, (0, 0, 0, 0))
        for key in clip.frame(tick):
            sheet = self._sheet(key.image)
            if sheet is None:
                continue
            x, y, w, h = key.source
            cell = sheet.crop((x, y, x + w, y + h))
            if key.mirrored:
                cell = cell.transpose(Image.FLIP_LEFT_RIGHT)
            canvas.alpha_composite(cell, (origin[0] + key.at[0], origin[1] + key.at[1]))
        return canvas


# Figures found in the Steam screenshots of Pocket Academy 3 (native_grid.py fetch pocket-academy-3):
# (shot, face sheet, body sheet, clip, tick, the clip's origin in the 1x grid).
SIGHTINGS = (
    (1, 'face_man20', 'body34', 'stand_d', 0, (234, 149)),
    (1, 'face_man00', 'body34', 'stand_d', 0, (220, 149)),
    (1, 'face_woman00', 'body34', 'stand_d', 0, (206, 149)),
    (4, 'face_woman15', 'body08', 'walk_d', 1, (164, 137)),
)
MATCH = 12.0  # mean difference per channel; the screenshots are JPEG, so not zero


def _difference(figure: Image.Image, shot: Image.Image, corner: tuple[int, int]) -> float:
    total = count = 0
    for y in range(figure.height):
        for x in range(figure.width):
            r, g, b, a = figure.getpixel((x, y))
            if a:
                there = shot.getpixel((corner[0] + x, corner[1] + y))
                total += abs(r - there[0]) + abs(g - there[1]) + abs(b - there[2])
                count += 3
    return total / count


def check() -> bool:
    """Draw each sighting and compare it with the screenshot; another body sheet is the control."""
    size, origin = (48, 48), (24, 40)
    ok = True
    pairs = []
    for shot_n, face, body, clip_name, tick, at in SIGHTINGS:
        shot = load_native('pocket-academy-3', shot_n)
        corner = (at[0] - origin[0], at[1] - origin[1])
        clip = read_clip('body', clip_name)
        ours = Figures(body=body, face=face).draw(clip, tick, size, origin)
        control = Figures(body='body00', face=face).draw(clip, tick, size, origin)
        diff, other = _difference(ours, shot, corner), _difference(control, shot, corner)
        ok &= diff < MATCH < other
        print(f'shot {shot_n} at {at}: {face} + {body}, {clip_name} tick {tick}  difference {diff:.1f}  (with body00: {other:.1f})')
        paper = Image.new('RGBA', size, PAPER)
        paper.alpha_composite(ours)
        pairs.append((paper, shot.crop((*corner, corner[0] + size[0], corner[1] + size[1])).convert('RGBA')))
    scale = 6
    sheet = Image.new('RGB', (len(pairs) * (2 * size[0] + 4) * scale, size[1] * scale), (255, 255, 255))
    for n, pair in enumerate(pairs):
        for k, image in enumerate(pair):
            big = image.resize((size[0] * scale, size[1] * scale), Image.NEAREST).convert('RGB')
            sheet.paste(big, ((n * (2 * size[0] + 4) + k * size[0]) * scale, 0))
    out = CACHE / '_assets' / 'check.png'
    sheet.save(out)
    print(f'{"all match" if ok else "MISMATCH"}; drawn (left) beside the screenshot (right): {out}')
    return ok


def clips_sheet(folder: str, names: list[str], body: str, face: str, out: Path, scale: int = 5) -> None:
    """Every tick of the named clips, the origin marked with a red cross."""
    figures = Figures(folder, body, face)
    tiles = []
    for name in names:
        clip = read_clip(folder, name)
        keys = [key for layer in clip.layers for key in layer if key.image >= 0 and key.tick < clip.ticks]
        left = min([key.at[0] for key in keys] + [0]) - 2
        top = min([key.at[1] for key in keys] + [0]) - 10
        right = max(key.at[0] + key.source[2] for key in keys) + 2
        bottom = max([key.at[1] + key.source[3] for key in keys] + [0]) + 3
        for tick in range(clip.ticks):
            tile = Image.new('RGBA', (right - left, bottom - top), PAPER)
            tile.alpha_composite(figures.draw(clip, tick, tile.size, (-left, -top)))
            tile = tile.resize((tile.width * scale, tile.height * scale), Image.NEAREST)
            draw = ImageDraw.Draw(tile)
            ox, oy = -left * scale, -top * scale
            draw.line([(ox - 5, oy), (ox + 5, oy)], fill=(255, 0, 0, 255))
            draw.line([(ox, oy - 5), (ox, oy + 5)], fill=(255, 0, 0, 255))
            draw.text((3, 2), f'{name} {tick}/{clip.ticks}', fill=(0, 0, 0, 255))
            tiles.append(tile)
    width, x, y, row_h, places = 2000, 0, 0, 0, []
    for tile in tiles:
        if x and x + tile.width > width:
            x, y, row_h = 0, y + row_h + 4, 0
        places.append((x, y))
        x, row_h = x + tile.width + 4, max(row_h, tile.height)
    sheet = Image.new('RGB', (max(px + t.width for (px, _), t in zip(places, tiles)), y + row_h), (255, 255, 255))
    for (px, py), tile in zip(places, tiles):
        sheet.paste(tile.convert('RGB'), (px, py))
    sheet.save(out)
    print(out)


def summary() -> None:
    """The numbers quoted in docs/pixel-art-study.md 2.12."""
    body = ASSETS / 'body'
    grids = Counter(read_opt(path)[:4] for path in body.glob('*.opt'))
    print(f'body/: {len(list(body.glob("*.png")))} sheets, {sum(grids.values())} with a cell map; cell size and grid:')
    for grid, n in grids.most_common(6):
        print(f'  {grid[0]}x{grid[1]} cells, {grid[2]} x {grid[3]}: {n}')

    outfits = [p.stem for p in sorted(body.glob('body[0-9]*.opt')) if read_opt(p)[:4] == (32, 32, 4, 4)]
    boxes = Counter()
    shapes: dict[frozenset, list[str]] = {}
    for name in outfits:
        cell = read_sheet('body', name).crop((0, 0, 32, 32))
        boxes[cell.getbbox()] += 1
        shape = frozenset((x, y) for y in range(32) for x in range(32) if cell.getpixel((x, y))[3])
        shapes.setdefault(shape, []).append(name)
    print(f'{len(outfits)} outfit sheets of 4 x 4 cells; bounds of the front standing cell: {boxes.most_common(3)}')
    print(f'  {len(shapes)} distinct silhouettes of that cell; the largest groups: {sorted(map(len, shapes.values()), reverse=True)[:4]}')
    faces = [p.stem for p in body.glob('face*.opt') if read_opt(p)[:4] == (32, 32, 4, 1)]
    head = Counter(read_sheet('body', name).crop((0, 0, 32, 32)).getbbox() for name in faces)
    print(f'{len(faces)} face sheets of 4 cells (front, back, smile, frown); bounds of the front head: {head.most_common(3)}')

    listed = read_list('body', 'seb.inf')
    plays: dict[str, set[bool]] = {}
    for stem, mirrored in listed.values():
        plays.setdefault(stem, set()).add(mirrored)
    print(f'{len(plays)} clips, {sum(len(v) == 2 for v in plays.values())} of them also played mirrored')
    print(f'  drawn from the front and from behind (_d and _l): {sum(1 for s in plays if s.endswith("_d") and s[:-2] + "_l" in plays)}')
    print(f'  from behind only: {sorted(s for s in plays if s.endswith("_l") and s[:-2] + "_d" not in plays)}')
    clips = {stem: read_clip('body', stem) for stem in plays}
    print(f'  ticks per clip: {sorted(Counter(clip.ticks for clip in clips.values()).items())}')
    offsets = Counter()
    for clip in clips.values():
        for tick in range(clip.ticks):
            frame = clip.frame(tick)
            bodies = [k for k in frame if k.image in OWN_BODY and k.source[2:] == (32, 32)]
            heads = [k for k in frame if k.image == OWN_FACE]
            if len(bodies) == 1 and len(heads) == 1:
                offsets[(heads[0].at[0] - bodies[0].at[0], heads[0].at[1] - bodies[0].at[1])] += 1
    print(f'  head cell from body cell (x, y), per tick: {offsets.most_common(5)}')
    for name in ('stand_d', 'stand_l', 'walk_d', 'sit_l'):
        clip = clips[name]
        print(f'  {name}: bounds from the origin {clip.rects[0]}; ' + ' | '.join(
            ' '.join(f'img {k.image} cell {k.source[0] // 32},{k.source[1] // 32} {k.source[2]}x{k.source[3]} at {k.at}' for k in clip.frame(t))
            for t in range(min(clip.ticks, 2))))

    chip = ASSETS / 'chip'
    names = read_list('chip', 'img.inf')
    pieces = Counter()
    rises = ok = 0
    for path in chip.glob('*.seb'):
        frame = [k for k in read_clip('chip', path.stem).frame(0) if k.image >= 0]
        pieces[min(len(frame), 9)] += 1
        for a, b in zip(frame[1:], frame[2:]):  # the first piece is the floor under the rest
            rises += 1
            ok += b.at[1] + b.source[3] >= a.at[1] + a.source[3]
    print(f'chip/: {len(list(chip.glob("*.seb")))} clips over {len(names)} images; pieces per clip (9 = nine or more): {sorted(pieces.items())}')
    print(f'  after the floor, a piece\'s lower edge is level with or below the one drawn before it: {ok} of {rises}')
    ground = read_clip('chip', 'ground')
    print(f'  ground tile: {ground.frame(0)[0].source[2:]}; classroom (class1): {read_clip("chip", "class1").frame(0)[0].source[2:]} at {read_clip("chip", "class1").frame(0)[0].at}')


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    commands = parser.add_subparsers(dest='command', required=True)
    commands.add_parser('summary')
    commands.add_parser('check')
    clips = commands.add_parser('clips')
    clips.add_argument('names', nargs='+')
    clips.add_argument('--dir', default='body')
    clips.add_argument('--body', default='body00')
    clips.add_argument('--face', default='face_man00')
    clips.add_argument('--out', type=Path, default=CACHE / '_assets' / 'clips.png')
    args = parser.parse_args()
    if not ASSETS.exists():
        raise SystemExit(f'no sprite files at {ASSETS}; see the top of this file')
    if args.command == 'summary':
        summary()
    elif args.command == 'check':
        raise SystemExit(0 if check() else 1)
    else:
        clips_sheet(args.dir, args.names, args.body, args.face, args.out)


if __name__ == '__main__':
    main()
