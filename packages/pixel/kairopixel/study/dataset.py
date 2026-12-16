"""Inventory and select native sprite cells for a training-data review.

Run from packages/pixel:
    python3 -m kairopixel.study.dataset stats
    python3 -m kairopixel.study.dataset export --category outfit --sheet 'body[0-9][0-9]' --limit 200
    python3 -m kairopixel.study.dataset figures --action walk --direction up-left --face 'face_man0?'

Outputs stay in .ref-cache/dataset by default. stats/export read sheet fragments.
figures assembles heads and outfits using animation clips and exports captions.
Directions are screen diagonals. run supports down-left/right, sit up-left/right.
Matched bodies and faces are combined as a Cartesian product, defaulting to one
face. Use --tick 0 for a single standing pose without breathing variants.
"""

from __future__ import annotations

import argparse
from collections import Counter
from fnmatch import fnmatchcase
import hashlib
import json
from pathlib import Path

from PIL import Image, ImageDraw

from . import kairo_assets as ka
from .native_grid import CACHE


def figures(args: argparse.Namespace) -> dict:
    """Assemble complete figures from clip layers before cropping or mirroring."""
    actions = {'stand': ('stand_d', 'stand_l'), 'walk': ('walk_d', 'walk_l'),
               'run': ('run', None), 'sit': (None, 'sit_l')}
    directions = {'down-left': (0, False), 'down-right': (0, True),
                  'up-left': (1, False), 'up-right': (1, True)}
    bodies = sorted(p.stem for p in (ka.ASSETS / 'body').glob('body*.png')
                    if p.stem[4:].isdigit() and any(fnmatchcase(p.stem, g) for g in args.body))
    faces = sorted(p.stem for p in (ka.ASSETS / 'body').glob('face*.png')
                   if any(fnmatchcase(p.stem, g) for g in args.face))
    if not bodies or not faces:
        raise ValueError('Body and face patterns must each match at least one sheet')
    jobs = []
    for action in args.action:
        for direction in args.direction:
            view, mirrored = directions[direction]
            name = actions[action][view]
            if name is None:
                raise ValueError(f'{action} has no supported clip for {direction}')
            clip = ka.read_clip('body', name)
            ticks = args.tick if args.tick is not None else range(clip.ticks)
            if any(t < 0 or t >= clip.ticks for t in ticks):
                raise ValueError(f'Tick outside {name} range 0..{clip.ticks - 1}')
            jobs.extend((action, direction, mirrored, name, clip, t) for t in ticks)
    out = args.out.expanduser().resolve()
    root = ka.ASSETS.resolve()
    if out == root or root in out.parents:
        raise ValueError('Output must be outside the source asset directory')
    out.mkdir(parents=True, exist_ok=False)
    (out / 'native').mkdir()
    seen, counts, previews = {}, Counter(), []
    selected = []
    with (out / 'inventory.jsonl').open('w') as inventory:
        for body in bodies:
            for face in faces:
                renderer = ka.Figures(body=body, face=face)
                for action, direction, mirrored, name, clip, tick in jobs:
                    identity = f'{body}-{face}-{name}-{tick}-{direction}'
                    record = dict(id=identity, body=body, face=face, action=action,
                                  direction=direction, clip=name, tick=tick, mirrored=mirrored)
                    layers = [key for key in clip.frame(tick) if key.image >= 0]
                    patches = []
                    for key in layers:
                        sheet = renderer._sheet(key.image)
                        x, y, w, h = key.source
                        if sheet is None or x + w > sheet.width or y + h > sheet.height:
                            break
                        patch = sheet.crop((x, y, x + w, y + h))
                        if patch.getchannel('A').getbbox() is None:
                            break
                        patches.append(patch)
                    reason = None
                    if (len(patches) != len(layers) or
                            not any(k.image in ka.OWN_BODY for k in layers) or
                            not any(k.image == ka.OWN_FACE for k in layers)):
                        reason = 'incomplete_layers'
                    else:
                        left = min(k.at[0] for k in layers)
                        top = min(k.at[1] for k in layers)
                        right = max(k.at[0] + k.source[2] for k in layers)
                        bottom = max(k.at[1] + k.source[3] for k in layers)
                        image = renderer.draw(clip, tick, (right - left, bottom - top), (-left, -top))
                        box = image.getchannel('A').getbbox()
                        image = image.crop(box)
                        if mirrored:
                            image = image.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
                        image.putdata([p if p[3] else (0, 0, 0, 0) for p in image.getdata()])
                        digest = hashlib.sha256(f'{image.size}:'.encode() + image.tobytes()).hexdigest()
                        record.update(size=list(image.size), sha256=digest,
                                      bounds=[left + box[0], top + box[1], left + box[2], top + box[3]],
                                      layers=[dict(image=k.image, source=k.source, at=k.at, mirrored=k.mirrored) for k in layers])
                        # Keep identical pixels with different action labels as distinct examples.
                        duplicate_key = (action, direction, digest)
                        if sum(p[3] > 0 for p in image.getdata()) < args.min_pixels:
                            reason = 'min_pixels'
                        elif max(image.size) > args.max_size:
                            reason = 'max_size'
                        elif args.opaque_only and any(0 < p[3] < 255 for p in image.getdata()):
                            reason = 'partial_alpha'
                        elif duplicate_key in seen:
                            reason = 'duplicate'
                            record['duplicate_of'] = seen[duplicate_key]
                        elif args.limit is not None and len(selected) >= args.limit:
                            reason = 'limit'
                        else:
                            seen[duplicate_key] = identity
                            record['file_name'] = f'native/{identity}.png'
                            pose = {'stand': 'standing', 'walk': 'walking', 'run': 'running', 'sit': 'sitting'}[action]
                            record['text'] = f'pixel art, full body character, {pose}, facing {direction}, isolated on transparent background'
                            image.save(out / record['file_name'])
                            (out / 'native' / f'{identity}.txt').write_text(record['text'] + '\n')
                            selected.append(record)
                            if len(previews) < 100:
                                previews.append((f'{body} {face}\n{action} {direction} t{tick}', image))
                    record['selection'] = reason or 'selected'
                    counts[record['selection']] += 1
                    inventory.write(json.dumps(record) + '\n')
    (out / 'selection.jsonl').write_text(''.join(json.dumps(r) + '\n' for r in selected))
    (out / 'metadata.jsonl').write_text(''.join(json.dumps(dict(file_name=r['file_name'], text=r['text'])) + '\n' for r in selected))
    report = dict(bodies=bodies, faces=faces, actions=args.action, directions=args.direction,
                  selection=dict(counts), selected_by_action=dict(Counter(r['action'] for r in selected)),
                  selected_by_direction=dict(Counter(r['direction'] for r in selected)),
                  pairing='Cartesian product of matched body and face sheets',
                  deduplication='Exact RGBA crop within each action and direction',
                  bounds='Unmirrored tight bounds relative to animation origin',
                  assets=str(root))
    (out / 'report.json').write_text(json.dumps(report, indent=2) + '\n')
    if previews:
        contact_sheet(previews, out / 'preview.png')
    return report


def category(folder: str, name: str) -> str:
    if folder == 'chip':
        return 'chip'
    if name.startswith('face'):
        return 'face'
    if name.startswith('body') and name[4:].isdigit():
        return 'outfit'
    return 'other'


def cells(root: Path):
    """Yield metadata and tight RGBA crops, including empty cells for inventory."""
    for folder in ('body', 'chip'):
        for path in sorted((root / folder).glob('*.png')):
            with Image.open(path) as source:
                png = source.convert('RGBA')
            opt = path.with_suffix('.opt')
            if opt.exists():
                cw, ch, cols, rows, entries = ka.read_opt(opt)
            else:
                cw, ch, cols, rows = *png.size, 1, 1
                entries = [(0, 0, 0, 0, cw, ch)]
            for index, entry in enumerate(entries):
                image = Image.new('RGBA', (cw, ch))
                if entry is not None:
                    x, y, sx, sy, w, h = entry
                    if sx + w > png.width or sy + h > png.height or x + w > cw or y + h > ch:
                        raise ValueError(f'{path}: cell {index} exceeds sheet or cell bounds')
                    image.alpha_composite(png.crop((sx, sy, sx + w, sy + h)), (x, y))
                box = image.getchannel('A').getbbox()
                crop = image.crop(box) if box else None
                visible = [p for p in crop.getdata() if p[3]] if crop else []
                # RGB under fully transparent pixels must not affect deduplication.
                if crop:
                    crop.putdata([p if p[3] else (0, 0, 0, 0) for p in crop.getdata()])
                digest = hashlib.sha256(
                    f'{crop.width}x{crop.height}:'.encode() + crop.tobytes()
                ).hexdigest() if crop else None
                yield {
                    'id': f'{folder}-{path.stem}-{index:04d}',
                    'source': path.relative_to(root).as_posix(),
                    'category': category(folder, path.stem),
                    'sheet': path.stem,
                    'cell': index,
                    'grid': [cw, ch, cols, rows],
                    'cell_position': [index % cols, index // cols],
                    'bbox': box,
                    'size': list(crop.size) if crop else [0, 0],
                    'pixels': len(visible),
                    'colours': len(set(p[:3] for p in visible)),
                    'partial_alpha_pixels': sum(p[3] != 255 for p in visible),
                    'sha256': digest,
                }, crop


def rejection(record: dict, args: argparse.Namespace) -> str | None:
    if not record['pixels']:
        return 'empty'
    if args.category and record['category'] not in args.category:
        return 'category'
    if args.sheet and not any(fnmatchcase(record['sheet'], pattern) for pattern in args.sheet):
        return 'sheet'
    if args.cell is not None and record['cell'] not in args.cell:
        return 'cell'
    if record['pixels'] < args.min_pixels:
        return 'min_pixels'
    if max(record['size']) > args.max_size:
        return 'max_size'
    if args.opaque_only and record['partial_alpha_pixels']:
        return 'partial_alpha'
    return None


def run(args: argparse.Namespace) -> dict:
    root = args.assets.expanduser().resolve()
    if not any((root / folder).is_dir() for folder in ('body', 'chip')):
        raise ValueError(f'No body/ or chip/ directory in {root}')
    out = args.out.expanduser().resolve()
    # Never overwrite a previous review or accidentally write inside source assets.
    if out == root or root in out.parents:
        raise ValueError('Output must be outside the source asset directory')
    out.mkdir(parents=True, exist_ok=False)
    inventory, selected, previews = [], [], []
    reasons, categories, grids = Counter(), Counter(), Counter()
    seen, all_hashes, sheets = set(), set(), set()
    for record, image in cells(root):
        sheets.add(record['source'])
        categories[record['category']] += 1
        grids['x'.join(map(str, record['grid'][:2]))] += 1
        if record['sha256']:
            all_hashes.add(record['sha256'])
        reason = rejection(record, args)
        if reason is None and record['sha256'] in seen:
            reason = 'duplicate'
        if reason is None:
            seen.add(record['sha256'])
            if args.limit is not None and len(selected) >= args.limit:
                reason = 'limit'
        record['selection'] = reason or 'selected'
        inventory.append(record)
        reasons[record['selection']] += 1
        if reason is not None:
            continue
        selected.append(record)
        if args.command == 'export':
            if len(previews) < 100:
                previews.append((record['id'], image.copy()))
            native = out / 'native'
            native.mkdir(exist_ok=True)
            image.save(native / f'{record["id"]}.png')
    report = {
        'assets': str(root),
        'sheets': len(sheets),
        'cells': len(inventory),
        'nonempty_cells': sum(bool(r['pixels']) for r in inventory),
        'unique_nonempty_cells': len(all_hashes),
        'categories': dict(sorted(categories.items())),
        'cell_sizes': dict(sorted(grids.items())),
        'selection': dict(sorted(reasons.items())),
        'filters': {k: getattr(args, k) for k in (
            'category', 'sheet', 'cell', 'min_pixels', 'max_size', 'opaque_only', 'limit',
        )},
        'notes': [
            'Exact deduplication uses tight RGBA crops, ignoring transparent RGB and cell offset.',
            'Selection is sorted by folder, sheet name, then cell index. Limit takes the first matches.',
            'Outfit and face cells are separate fragments. Chip cells can be room or furniture parts.',
            'Unmapped PNGs are inventoried as one image, which may still contain multiple sprites.',
            'No semantic captions, character assembly, resizing or augmentation has been applied.',
        ],
    }
    (out / 'report.json').write_text(json.dumps(report, indent=2) + '\n')
    for name, records in (('inventory', inventory), ('selection', selected)):
        (out / f'{name}.jsonl').write_text(''.join(json.dumps(r) + '\n' for r in records))
    if previews:
        contact_sheet(previews, out / 'preview.png')
    return report


def contact_sheet(previews: list, path: Path) -> None:
    """First 100 selected cells, integer nearest-neighbour zoom on a review sheet."""
    tile_w, tile_h, columns = 160, 180, 10
    sheet = Image.new('RGB', (columns * tile_w, ((len(previews) + columns - 1) // columns) * tile_h), '#ddd6cb')
    draw = ImageDraw.Draw(sheet)
    for n, (name, image) in enumerate(previews):
        x, y = n % columns * tile_w, n // columns * tile_h
        scale = max(1, min(4, (tile_w - 8) // image.width, (tile_h - 40) // image.height))
        image = image.resize((image.width * scale, image.height * scale), Image.Resampling.NEAREST)
        sheet.paste(image, (x + (tile_w - image.width) // 2, y + 38), image)
        draw.text((x + 4, y + 3), name, fill='black')
    sheet.save(path)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('command', choices=('stats', 'export', 'figures'))
    parser.add_argument('--body', action='append', help='Body-sheet glob for figures, repeatable')
    parser.add_argument('--face', action='append', help='Face-sheet glob for figures, default face_man00')
    parser.add_argument('--action', action='append', choices=('stand', 'walk', 'run', 'sit'))
    parser.add_argument('--direction', action='append', choices=('down-left', 'down-right', 'up-left', 'up-right'))
    parser.add_argument('--tick', type=int, action='append', help='Animation tick for figures, default all')
    parser.add_argument('--assets', type=Path, default=ka.ASSETS)
    parser.add_argument('--out', type=Path, default=CACHE / 'dataset')
    parser.add_argument('--category', action='append', choices=('outfit', 'face', 'chip', 'other'))
    parser.add_argument('--sheet', action='append', help='Sheet-name glob, repeatable')
    parser.add_argument('--cell', type=int, action='append', help='Zero-based cell index, repeatable')
    parser.add_argument('--min-pixels', type=int, default=1)
    parser.add_argument('--max-size', type=int, default=128, help='Maximum tight width and height')
    parser.add_argument('--opaque-only', action='store_true', help='Reject partial alpha, retain transparent backgrounds')
    parser.add_argument('--limit', type=int)
    args = parser.parse_args()
    if args.min_pixels < 1 or args.max_size < 1 or (args.limit is not None and args.limit < 1):
        parser.error('Pixel, size and limit values must be positive')
    if args.cell and min(args.cell) < 0:
        parser.error('Cell indices must be nonnegative')
    if args.command == 'figures':
        if args.assets != ka.ASSETS or args.category or args.sheet or args.cell is not None:
            parser.error('figures uses default assets and --body/--face filters')
        args.body = list(dict.fromkeys(args.body or ['body[0-9][0-9]']))
        args.face = list(dict.fromkeys(args.face or ['face_man00']))
        args.action = list(dict.fromkeys(args.action or ['stand']))
        args.direction = list(dict.fromkeys(args.direction or ['down-left']))
        if args.tick is not None:
            args.tick = list(dict.fromkeys(args.tick))
    try:
        print(json.dumps(figures(args) if args.command == 'figures' else run(args), indent=2))
        print(f'Written to {args.out}')
    except (ValueError, OSError) as error:
        parser.exit(1, f'{error}\n')


if __name__ == '__main__':
    main()
