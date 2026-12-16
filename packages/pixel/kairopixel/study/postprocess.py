"""Snap a generated sprite to the 32x32 grid and map it onto the source palette.

The source figures include a two-row dark base under the feet, so the base the
model draws is part of the style and is kept. Only two steps are applied:
nearest-neighbour snapping to the native grid, then nearest-colour mapping onto
the palette observed in the source figures.

Run from packages/pixel:
    python3 -m kairopixel.study.postprocess --source .ref-cache/figures-r2/merged --in <dir> --out <dir>
"""

from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
from PIL import Image


def palette_from(source: Path) -> np.ndarray:
    colours: set[tuple[int, int, int]] = set()
    for path in source.glob('native/*.png'):
        with Image.open(path) as raw:
            sprite = raw.convert('RGBA')
        canvas = Image.new('RGBA', (32, 32), 'white')
        canvas.alpha_composite(sprite, ((32 - sprite.width) // 2, 29 - sprite.height))
        for row in np.asarray(canvas.convert('RGB')).reshape(-1, 3):
            colours.add(tuple(int(v) for v in row))
    return np.array(sorted(colours), dtype=np.int32)


def snap_and_map(image: Image.Image, palette: np.ndarray) -> np.ndarray:
    snapped = np.asarray(image.convert('RGB').resize((32, 32), Image.Resampling.NEAREST), dtype=np.int32)
    flat = snapped.reshape(-1, 3)
    distance = ((flat[:, None, :] - palette[None, :, :]) ** 2).sum(2)
    return palette[distance.argmin(1)].reshape(32, 32, 3).astype(np.uint8)




def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, required=True, help='Figure selection with native/*.png')
    parser.add_argument('--in', dest='input', type=Path, required=True, help='Directory of generated PNGs')
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    palette = palette_from(args.source)
    args.out.mkdir(parents=True, exist_ok=True)
    for path in sorted(args.input.glob('*.png')):
        if path.name.startswith(('before', 'contact', 'snapped')):
            continue
        with Image.open(path) as raw:
            cleaned = snap_and_map(raw, palette)
        Image.fromarray(cleaned).save(args.out / path.name)
        print(path.name)


if __name__ == '__main__':
    main()
