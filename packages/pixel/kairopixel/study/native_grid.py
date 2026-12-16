"""
Reference-sample research tool: fetch public Steam store screenshots of Kairosoft games and
recover their lossless 1x native pixel grid by phase-locked downsampling.

Samples are study material only. They are cached in packages/pixel/.ref-cache/ (gitignored)
and must never be committed or copied into shipped assets.

Usage:
    python3 -m kairopixel.study.native_grid fetch game-dev-story cafe-master-story
    python3 -m kairopixel.study.native_grid zoom game-dev-story 0 --box 150 90 60 40 --scale 12
    python3 -m kairopixel.study.native_grid fetch-all     # every Kairosoft game on Steam
"""

from __future__ import annotations
import argparse
import json
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw

CACHE = Path(__file__).resolve().parents[2] / '.ref-cache'

# Steam app IDs of the games studied in docs/pixel-art-study.md.
STEAM_APPS: dict[str, int] = {
    'game-dev-story': 1847240,
    'hot-springs-story-2': 2089450,
    'cafe-master-story': 2427100,
    'burger-bistro-story': 1933990,
    'forest-camp-story': 1983690,
    'convenience-stories': 2119650,
    'pocket-academy-3': 2191490,
    'dungeon-village-2': 1983710,
    'tropical-resort-story': 2119680,
    'mega-mall-story': 1923680,
}

# A screenshot counts as integer-upscaled when the gradient energy on the best phase is at
# least this many times the mean of the other phases (store JPEGs measure 1.4x to 5x).
MIN_PEAK_RATIO = 1.3


def _axis_energy(img: Image.Image, axis: int) -> list[float]:
    """Mean absolute difference between neighbouring pixel columns (axis=0) or rows (axis=1)."""
    w, h = img.size
    if axis == 0:
        diff = ImageChops.difference(img.crop((0, 0, w - 1, h)), img.crop((1, 0, w, h)))
        strip = diff.convert('L').resize((w - 1, 1), Image.BOX)
    else:
        diff = ImageChops.difference(img.crop((0, 0, w, h - 1)), img.crop((0, 1, w, h)))
        strip = diff.convert('L').resize((1, h - 1), Image.BOX)
    return [float(v) for v in strip.tobytes()]


def detect_step(energy: list[float], steps: tuple[int, ...] = (2, 3, 4, 5)) -> tuple[int, int, float]:
    """
    Returns (step, sample_phase, peak_ratio). Block edges concentrate gradient energy on one
    phase; the sample phase is the centre of the block that follows that edge.
    """
    best = (1, 0, 1.0)
    for step in steps:
        sums = [sum(energy[ph::step]) / len(energy[ph::step]) for ph in range(step)]
        edge = max(range(step), key=lambda ph: sums[ph])
        rest = [s for ph, s in enumerate(sums) if ph != edge]
        ratio = sums[edge] / (sum(rest) / len(rest) + 1e-9)
        if ratio > best[2]:
            best = (step, (edge + 1 + step // 2) % step, ratio)
    return best


def to_native(img: Image.Image) -> tuple[Image.Image | None, dict]:
    """Phase-locked nearest sampling of an integer-upscaled screenshot down to its 1x grid."""
    img = img.convert('RGB')
    sx, px, rx = detect_step(_axis_energy(img, 0))
    sy, py, ry = detect_step(_axis_energy(img, 1))
    info = {'step': [sx, sy], 'phase': [px, py], 'peak_ratio': [round(rx, 2), round(ry, 2)]}
    if sx != sy or min(rx, ry) < MIN_PEAK_RATIO:
        return None, info
    w, h = img.size
    nw, nh = (w - px + sx - 1) // sx, (h - py + sy - 1) // sy
    src = img.load()
    out = Image.new('RGB', (nw, nh))
    dst = out.load()
    for y in range(nh):
        for x in range(nw):
            dst[x, y] = src[px + x * sx, py + y * sy]
    return out, info


def load_native(slug: str, index: int) -> Image.Image:
    return Image.open(CACHE / slug / f'{index}.native.png').convert('RGB')


def isolate_sprite(
    native: Image.Image,
    box: tuple[int, int, int, int],
    floor_boxes: tuple[tuple[int, int, int, int], ...],
    tolerance: int = 30,
) -> dict[tuple[int, int], tuple[int, int, int]]:
    """
    Cut a sprite out of a native grid. Background pixels are flood-filled from the edges of
    `box` (x, y, w, h); a pixel counts as background when it is within `tolerance` (summed RGB
    distance) of a colour found in one of `floor_boxes`, patches of bare background next to the
    sprite. The sprite's dark outline stops the fill. Returns {(x, y): rgb} relative to the box.
    """
    x0, y0, w, h = box
    crop = native.crop((x0, y0, x0 + w, y0 + h)).load()
    source = native.load()
    floor = {source[x, y] for fx, fy, fw, fh in floor_boxes for x in range(fx, fx + fw) for y in range(fy, fy + fh)}

    def is_floor(c: tuple[int, int, int]) -> bool:
        return any(abs(c[0] - f[0]) + abs(c[1] - f[1]) + abs(c[2] - f[2]) <= tolerance for f in floor)

    background: set[tuple[int, int]] = set()
    stack = [(x, y) for x in range(w) for y in (0, h - 1)] + [(x, y) for y in range(h) for x in (0, w - 1)]
    while stack:
        x, y = stack.pop()
        if (x, y) in background or not (0 <= x < w and 0 <= y < h) or not is_floor(crop[x, y]):
            continue
        background.add((x, y))
        stack += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
    return {(x, y): crop[x, y] for y in range(h) for x in range(w) if (x, y) not in background}


# Games built on someone else's characters; their sprites are not Kairosoft's house style.
LICENSED = ('one piece', 'doraemon')


def discover_kairosoft_apps() -> dict[str, int]:
    """Every Kairosoft game on Steam, as {slug: app id}, from the store's developer search."""
    apps: dict[str, int] = {}
    for start in range(0, 300, 50):
        query = urllib.parse.urlencode({
            'developer': 'Kairosoft Co.,Ltd', 'category1': 998, 'json': 1, 'count': 50, 'start': start, 'cc': 'us',
        })
        with urllib.request.urlopen(f'https://store.steampowered.com/search/results/?{query}', timeout=30) as res:
            items = json.load(res)['items']
        if not items:
            break
        for item in items:
            match = re.search(r'/apps/(\d+)/', item['logo'])
            if match and not any(word in item['name'].lower() for word in LICENSED):
                apps[re.sub(r'[^a-z0-9]+', '-', item['name'].lower()).strip('-')] = int(match.group(1))
    return apps


def fetch_all() -> None:
    """Fetch every Kairosoft game not cached yet, one request at a time."""
    apps = discover_kairosoft_apps()
    (CACHE / 'catalog.json').write_text(json.dumps(apps, indent=2, sort_keys=True))
    for slug, appid in sorted(apps.items()):
        if (CACHE / slug / 'report.json').exists():
            continue
        try:
            fetch(slug, appid)
        except Exception as error:  # one broken store page must not stop the batch
            print(f'{slug}: skipped ({error})')
        time.sleep(1)


def fetch(slug: str, appid: int | None = None) -> None:
    appid = appid or STEAM_APPS[slug]
    out_dir = CACHE / slug
    out_dir.mkdir(parents=True, exist_ok=True)
    url = f'https://store.steampowered.com/api/appdetails?appids={appid}&l=english'
    with urllib.request.urlopen(url, timeout=30) as res:
        data = json.load(res)[str(appid)]['data']
    report = []
    for i, shot in enumerate(data['screenshots']):
        # Dropping the ".1920x1080" suffix returns the original upload (1280x720 for Kairosoft).
        original = shot['path_full'].split('?')[0].replace('.1920x1080', '')
        raw_path = out_dir / f'{i}.jpg'
        if not raw_path.exists():
            with urllib.request.urlopen(original, timeout=60) as res:
                raw_path.write_bytes(res.read())
        img = Image.open(raw_path)
        native, info = to_native(img)
        info.update({'index': i, 'source': list(img.size)})
        if native:
            native.save(out_dir / f'{i}.native.png')
            info['native'] = list(native.size)
        report.append(info)
        print(f'{slug}/{i}: {info}')
    (out_dir / 'report.json').write_text(json.dumps(report, indent=2))


def zoom(slug: str, index: int, box: tuple[int, int, int, int], scale: int) -> Path:
    """Write an enlarged crop of a native grid with pixel grid lines and coordinate rulers."""
    native = Image.open(CACHE / slug / f'{index}.native.png').convert('RGB')
    x0, y0, w, h = box
    crop = native.crop((x0, y0, x0 + w, y0 + h)).resize((w * scale, h * scale), Image.NEAREST)
    margin = 22
    sheet = Image.new('RGB', (w * scale + margin, h * scale + margin), (255, 255, 255))
    sheet.paste(crop, (margin, margin))
    draw = ImageDraw.Draw(sheet)
    for i in range(w + 1):
        major = (x0 + i) % 5 == 0
        draw.line([(margin + i * scale, margin), (margin + i * scale, margin + h * scale)],
                  fill=(0, 0, 0) if major else (150, 150, 150), width=1)
        if major and i < w:
            draw.text((margin + i * scale + 1, 5), str(x0 + i), fill=(0, 0, 0))
    for j in range(h + 1):
        major = (y0 + j) % 5 == 0
        draw.line([(margin, margin + j * scale), (margin + w * scale, margin + j * scale)],
                  fill=(0, 0, 0) if major else (150, 150, 150), width=1)
        if major and j < h:
            draw.text((1, margin + j * scale + 1), str(y0 + j), fill=(0, 0, 0))
    out_path = CACHE / slug / f'{index}.zoom_{x0}_{y0}_{w}x{h}.png'
    sheet.save(out_path)
    return out_path


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest='cmd', required=True)
    p_fetch = sub.add_parser('fetch', help='download screenshots and extract 1x native grids')
    p_fetch.add_argument('games', nargs='+', choices=sorted(STEAM_APPS))
    sub.add_parser('fetch-all', help='fetch every Kairosoft game on Steam that is not cached yet')
    p_zoom = sub.add_parser('zoom', help='export an enlarged crop with coordinate rulers')
    p_zoom.add_argument('game')
    p_zoom.add_argument('index', type=int)
    p_zoom.add_argument('--box', type=int, nargs=4, metavar=('X', 'Y', 'W', 'H'), required=True)
    p_zoom.add_argument('--scale', type=int, default=12)
    args = parser.parse_args()
    if args.cmd == 'fetch':
        for slug in args.games:
            fetch(slug)
    elif args.cmd == 'fetch-all':
        fetch_all()
    else:
        print(zoom(args.game, args.index, tuple(args.box), args.scale))


if __name__ == '__main__':
    main()
