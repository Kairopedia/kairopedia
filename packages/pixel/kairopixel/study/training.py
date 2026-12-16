"""Package selected figures and a private Colab notebook for a FLUX.2 klein LoRA.

Run from packages/pixel:
    python3 -m kairopixel.study.training --source .ref-cache/figures-training-v1 --out .ref-cache/colab-flux-v1

The notebook embeds the dataset archive, so Colab needs no second upload. It
trains a LoRA on FLUX.2 klein Base 4B at the sprite's native grid scale, then
writes before/after samples and the LoRA to Drive and releases the runtime.
"""

from __future__ import annotations

import argparse
import base64
from collections import Counter
import hashlib
from io import BytesIO
import json
from pathlib import Path
import zipfile

from PIL import Image


MODEL_ID = 'black-forest-labs/FLUX.2-klein-base-4B'
TRAINER_URL = 'https://raw.githubusercontent.com/huggingface/diffusers/v0.43.0/examples/dreambooth/train_dreambooth_lora_flux2_klein.py'
TRAINER_SHA256 = 'abb165f73fe31190370759a799836af6c7eb779640af3033c7a3c568eb684d56'
# Qwen3 hidden layers used by FLUX.2 klein. The trainer defaults to Mistral's
# [10, 20, 30], which does not match the released klein pipeline.
TEXT_ENCODER_LAYERS = (9, 18, 27)
RESOLUTION = 512
DROP_ACTIONS = {'sit'}
# Canvas position of the animation origin; the ground shadow is centred one pixel left of it.
ORIGIN = (16, 28)
# Walk and run clips alternate the standing frame (ticks 0 and 2) with two stride frames.
# Only the stride frames are those actions, and each needs its own caption.
STRIDES = {'walk': {1: 1, 3: 2}, 'run': {1: 1, 3: 2}}
# 512px so each sprite pixel covers 2x2 latent cells. With correct stride frames and garment
# captions the loss kept falling until about step 1600 at batch 4, and 2400 sampled best.
MAX_STEPS = 2400
CHECKPOINT_STEPS = 600
RANK = 32


def _wrap(text: str, width: int = 100) -> str:
    return '\n'.join(text[i:i + width] for i in range(0, len(text), width))


def _cell(source: str) -> dict:
    compile(source, 'colab-cell', 'exec')
    return dict(cell_type='code', metadata=dict(id=f'c{abs(hash(source)) % 10**8}'),
                execution_count=None, outputs=[], source=source.splitlines(keepends=True))


def notebook_cells(archive_b64: str, digest: str, report: dict) -> list[str]:
    setup = '''# 1/4  Dataset: embedded archive, extracted and verified.
# Colab Drive mounting is unreliable for long unattended runs, so the run
# directory lives on the runtime disk and the last cell downloads a bundle.
import base64, hashlib, json, zipfile
from pathlib import Path

run_dir = Path('/content/kairopixel-run')
run_dir.mkdir(parents=True, exist_ok=True)
print('RUN_DIR', run_dir)

ARCHIVE_SHA256 = '%(digest)s'
ARCHIVE_B64 = """
%(b64)s
"""
archive = base64.b64decode(ARCHIVE_B64)
assert hashlib.sha256(archive).hexdigest() == ARCHIVE_SHA256, 'dataset checksum mismatch'
root = Path('/content/kairopixel')
root.mkdir(exist_ok=True)
zip_path = root / 'figures-training.zip'
zip_path.write_bytes(archive)
with zipfile.ZipFile(zip_path) as z:
    assert all(not Path(n).is_absolute() and '..' not in Path(n).parts for n in z.namelist())
    z.extractall(root)
report = json.loads((root / 'report.json').read_text())
assert len(list((root / 'train').glob('*.png'))) == report['train']
assert len(list((root / 'eval').glob('*.png'))) == report['evaluation']
print(json.dumps(report, indent=2))
print('DATASET_OK')
''' % dict(digest=digest, b64=_wrap(archive_b64))

    environment = '''# 2/4  Environment: pinned diffusers, then verify the exact classes the trainer imports.
import subprocess, sys, torch
print('python', sys.version.split()[0], '| torch', torch.__version__)
subprocess.run([sys.executable, '-m', 'pip', 'install', '-q', '-U',
                'diffusers==0.43.0', 'accelerate', 'peft>=0.17', 'datasets',
                'bitsandbytes', 'ftfy', 'sentencepiece', 'tensorboard',
                'safetensors>=0.8'], check=True)
import diffusers, transformers, peft, accelerate, bitsandbytes
print('diffusers', diffusers.__version__, '| transformers', transformers.__version__,
      '| peft', peft.__version__, '| accelerate', accelerate.__version__)
from diffusers import Flux2KleinPipeline, Flux2Transformer2DModel
from transformers import Qwen3ForCausalLM, Qwen2TokenizerFast
assert torch.cuda.is_available(), 'Select an L4 GPU runtime'
props = torch.cuda.get_device_properties(0)
print('GPU', torch.cuda.get_device_name(0), round(props.total_memory / 1e9, 1), 'GB VRAM')
assert props.total_memory > 20e9, 'Expected the 22.5GB L4 runtime'
(run_dir / 'environment.txt').write_text(
    '\\n'.join([sys.version, 'torch ' + torch.__version__, 'diffusers ' + diffusers.__version__,
                'transformers ' + transformers.__version__, 'peft ' + peft.__version__,
                'GPU ' + torch.cuda.get_device_name(0)]) + '\\n')
print('ENV_OK')
'''

    train = '''# 3/4  Train. Checkpoints land in RUN_DIR every %(checkpoint)d steps.
import hashlib, subprocess, sys, threading, time, urllib.request
trainer_path = Path('/content/kairopixel/train_flux2_klein.py')
if not trainer_path.exists():
    trainer = urllib.request.urlopen('%(url)s', timeout=120).read()
    assert hashlib.sha256(trainer).hexdigest() == '%(sha)s', 'trainer checksum mismatch'
    trainer_path.write_bytes(trainer)
source = trainer_path.read_text()
OLD = """            instance_images = [Image.open(path) for path in list(Path(instance_data_root).iterdir())]
            self.custom_instance_prompts = None"""
NEW = """            meta_path = Path(instance_data_root) / 'metadata.jsonl'
            if meta_path.exists():
                rows = [json.loads(line) for line in meta_path.read_text().splitlines() if line.strip()]
                instance_images = [Image.open(Path(instance_data_root) / row['file_name']) for row in rows]
                self.custom_instance_prompts = [row['text'] for row in rows]
            else:
                instance_images = [Image.open(p) for p in sorted(Path(instance_data_root).iterdir()) if p.suffix.lower() == '.png']
                self.custom_instance_prompts = None"""
assert source.count(OLD) == 1, 'trainer patch target moved'
trainer_path.write_text(source.replace(OLD, NEW))

command = [sys.executable, str(trainer_path),
    '--pretrained_model_name_or_path', '%(model)s',
    '--instance_data_dir', '/content/kairopixel/train',
    '--output_dir', str(run_dir),
    '--instance_prompt', 'kpxsprite pixel art, full body character, isolated on white background',
    '--caption_column', 'text',
    '--resolution', '%(resolution)d', '--center_crop',
    '--train_batch_size', '4', '--gradient_accumulation_steps', '1',
    '--gradient_checkpointing', '--cache_latents',
    '--mixed_precision', 'bf16', '--allow_tf32',
    '--optimizer', 'AdamW', '--use_8bit_adam',
    '--rank', '%(rank)d', '--lora_alpha', '%(rank)d',
    '--learning_rate', '0.0001', '--lr_scheduler', 'constant', '--lr_warmup_steps', '100',
    '--max_train_steps', '%(steps)d',
    '--checkpointing_steps', '%(checkpoint)d', '--checkpoints_total_limit', '3',
    '--text_encoder_out_layers', *'%(layers)s'.split(),
    '--max_sequence_length', '128',
    '--seed', '42', '--report_to', 'tensorboard', '--skip_final_inference']
(run_dir / 'command.json').write_text(json.dumps(command, indent=2))
log_path = run_dir / 'training.log'
started = time.time()
proc = subprocess.Popen(command, stdout=log_path.open('w'), stderr=subprocess.STDOUT)
while proc.poll() is None:
    time.sleep(60)
    text = log_path.read_text(errors='replace')
    print(f'[{int(time.time() - started)}s]', text.strip().splitlines()[-1][:200] if text.strip() else 'starting')
    sys.stdout.flush()
code = proc.wait()
print('exit', code, 'after', int(time.time() - started), 's')
tail = log_path.read_text(errors='replace')[-4000:]
print(tail)
if code != 0:
    (run_dir / 'FAILED.txt').write_text(tail)
    raise SystemExit(f'training failed with exit {code}')
(run_dir / 'TRAINED').write_text('ok\\n')
print('TRAIN_OK', run_dir)
''' % dict(checkpoint=CHECKPOINT_STEPS, url=TRAINER_URL, sha=TRAINER_SHA256,
           model=MODEL_ID, resolution=RESOLUTION, steps=MAX_STEPS, rank=RANK,
           layers=' '.join(str(i) for i in TEXT_ENCODER_LAYERS))

    sample_script = '''import json, sys, torch
from pathlib import Path
from PIL import Image
from diffusers import Flux2KleinPipeline

run_dir = Path(sys.argv[1])
prompts = json.loads((run_dir / 'prompts.json').read_text())
pipe = Flux2KleinPipeline.from_pretrained('%(model)s', torch_dtype=torch.bfloat16)
pipe.enable_model_cpu_offload()

def render(tag):
    images = []
    for i, prompt in enumerate(prompts):
        generator = torch.Generator('cpu').manual_seed(1000 + i)
        image = pipe(prompt=prompt, height=%(resolution)d, width=%(resolution)d,
                     num_inference_steps=28, guidance_scale=4.0,
                     text_encoder_out_layers=%(layers)s,
                     generator=generator).images[0]
        image.save(run_dir / f'{tag}-{i}.png')
        images.append(image)
        print(tag, i, 'done')
    return images

before = render('before')
pipe.load_lora_weights(str(run_dir))
after = render('after')
scale = 2
sheet = Image.new('RGB', (len(prompts) * %(resolution)d * scale, 2 * %(resolution)d * scale), 'white')
for row, images in enumerate((before, after)):
    for col, image in enumerate(images):
        sheet.paste(image.resize((%(resolution)d * scale, %(resolution)d * scale), Image.Resampling.LANCZOS),
                    (col * %(resolution)d * scale, row * %(resolution)d * scale))
sheet.save(run_dir / 'contact-sheet.png')
print('rows: top=base model, bottom=LoRA')
''' % dict(model=MODEL_ID, resolution=RESOLUTION, layers=tuple(TEXT_ENCODER_LAYERS))

    sample = '''# 4/4  Samples: baseline and LoRA with identical prompts, seeds and settings.
import subprocess, sys
sample_path = Path('/content/kairopixel/sample_flux2.py')
sample_path.write_text(%(script)r)
prompts = [
    'kpxsprite pixel art, full body character, standing, facing down-left, isolated on white background',
    'kpxsprite pixel art, full body character, standing, facing up-left, isolated on white background',
    'kpxsprite pixel art, full body character, walking, facing down-left, isolated on white background',
    'kpxsprite pixel art, full body character, running, facing up-left, isolated on white background',
    'kpxsprite pixel art, full body character, a chef wearing a white hat and apron, standing, facing down-left, isolated on white background',
    'kpxsprite pixel art, full body character, a knight in steel armor with a red plume, walking, facing up-left, isolated on white background',
]
(run_dir / 'prompts.json').write_text(json.dumps(prompts, indent=2))
subprocess.run([sys.executable, str(sample_path), str(run_dir)], check=True)
from IPython.display import display
from PIL import Image
display(Image.open(run_dir / 'contact-sheet.png'))
import zipfile
bundle = Path('/content/kairopixel-output.zip')
with zipfile.ZipFile(bundle, 'w', zipfile.ZIP_DEFLATED) as z:
    for path in sorted(run_dir.rglob('*')):
        if path.is_file() and 'checkpoint-' not in path.parts:
            z.write(path, path.relative_to(run_dir))
print('BUNDLE', bundle, round(bundle.stat().st_size / 1e6, 1), 'MB')
from google.colab import files
files.download(str(bundle))
(run_dir / 'COMPLETE').write_text('LoRA, logs and samples saved.\\n')
print('COMPLETE', run_dir)
''' % dict(script=sample_script)

    release = '''# Release the paid runtime after the bundle download finishes.
from google.colab import runtime
runtime.unassign()
'''

    return [setup, environment, train, sample, release]



def _colour_name(rgb: tuple[int, int, int]) -> str:
    import colorsys
    r, g, b = (v / 255 for v in rgb)
    h, s, v = colorsys.rgb_to_hsv(r, g, b)
    h *= 360
    if v < 0.18:
        return 'black'
    if s < 0.12:
        return 'gray' if v < 0.85 else 'white'
    if h < 15 or h >= 345:
        return 'red'
    if h < 40:
        return 'brown' if (v < 0.55 or s < 0.45) else 'orange'
    if h < 65:
        return 'yellow'
    if h < 160:
        return 'green'
    if h < 200:
        return 'cyan'
    if h < 250:
        return 'blue'
    if h < 290:
        return 'purple'
    return 'pink'


def outfit_phrase(canvas: Image.Image) -> str:
    """Name the dominant outfit colours of the body band, ignoring skin and outline."""
    import colorsys
    from collections import Counter
    pixels = canvas.convert('RGB')
    array = list(pixels.getdata())
    mask = [sum(p) < 720 for p in array]
    rows = [i // 32 for i, m in enumerate(mask) if m]
    top, bottom = min(rows), max(rows)
    height = bottom - top + 1
    base_rows = [p for y in range(bottom - 1, bottom + 1) for x in range(32) if mask[y * 32 + x] for p in [array[y * 32 + x]]]
    base = Counter(base_rows).most_common(1)[0][0] if base_rows else None
    counts: Counter[str] = Counter()
    for y in range(top + int(height * 0.50), top + int(height * 0.86)):
        for x in range(32):
            colour = array[y * 32 + x]
            if not mask[y * 32 + x] or colour == base or min(colour) > 235 or sum(colour) < 170:
                continue
            r, g, b = (v / 255 for v in colour)
            h, s, v = colorsys.rgb_to_hsv(r, g, b)
            if 8 <= h * 360 <= 45 and 0.12 <= s <= 0.62 and 0.55 <= v <= 1.0:
                continue
            counts[_colour_name(colour)] += 1
    total = sum(counts.values())
    if not total:
        return ''
    ranked = counts.most_common()
    names = [ranked[0][0]]
    if len(ranked) > 1 and ranked[1][1] >= total * 0.20 and ranked[0][1] < total * 0.55:
        names.append(ranked[1][0])
    return ' and '.join(names)


def package(source: Path, out: Path, outfits: dict[str, str] | None = None) -> dict:
    records = [json.loads(line) for line in (source / 'selection.jsonl').read_text().splitlines()
               if json.loads(line)['action'] not in DROP_ACTIONS]
    if not records:
        raise ValueError('Selection is empty')
    # Keep all faces and directions of a held-out outfit together.
    bodies = sorted({r['body'] for r in records}, key=lambda b: hashlib.sha256(b.encode()).hexdigest())
    held_out = set(bodies[:max(1, len(bodies) // 10)])
    out.mkdir(parents=True, exist_ok=False)
    counts = Counter()
    preview = Image.new('RGB', (8 * 128, 4 * 128), 'white')
    with zipfile.ZipFile(out / 'figures-training.zip', 'w', zipfile.ZIP_DEFLATED) as archive:
        metadata = {'train': [], 'eval': []}
        for i, record in enumerate(records):
            image_path = (source / record['file_name']).resolve()
            if source.resolve() not in image_path.parents:
                raise ValueError('Image path escapes source directory')
            with Image.open(image_path) as original:
                image = original.convert('RGBA')
            if image.width > 32 or image.height > 29 or set(image.getchannel('A').getdata()) - {0, 255}:
                raise ValueError(f'Expected opaque sprite at most 32px: {image_path}')
            # Anchor on the animation origin, not the tight crop, so the ground shadow sits at the
            # same pixels in every frame and the feet move relative to it as they do in the game.
            left, top, right, _ = record['bounds']
            x0 = ORIGIN[0] - 1 - right if record['mirrored'] else ORIGIN[0] + left
            y0 = ORIGIN[1] + top
            if x0 < 0 or y0 < 0 or x0 + image.width > 32 or y0 + image.height > 32:
                raise ValueError(f'Sprite leaves the 32px canvas: {image_path}')
            canvas = Image.new('RGBA', (32, 32), 'white')
            canvas.alpha_composite(image, (x0, y0))
            canvas = canvas.convert('RGB')
            if i < 32:
                preview.paste(canvas.resize((128, 128), Image.Resampling.NEAREST), (i % 8 * 128, i // 8 * 128))
            split = 'eval' if record['body'] in held_out else 'train'
            name = record['id'] + '.png'
            buffer = BytesIO()
            canvas.resize((1024, 1024), Image.Resampling.NEAREST).save(buffer, format='PNG')
            archive.writestr(f'{split}/{name}', buffer.getvalue())
            text = record['text'].replace('transparent background', 'white background')
            if record['action'] in STRIDES:
                if record['tick'] not in STRIDES[record['action']]:
                    raise ValueError(f'{record["id"]}: this tick reuses the standing frame')
                pose = text.split(', ')[2]
                text = text.replace(pose, f'{pose}, stride {STRIDES[record["action"]][record["tick"]]}', 1)
            view = 'seen from behind' if record['direction'].startswith('up') else 'seen from the front'
            text = text.replace('facing ', f'{view}, ', 1)
            # A hand-written garment description beats the colour guess: one colour word per outfit
            # taught the model flat single-colour clothes.
            outfit = (outfits or {}).get(record['body']) or f'a {outfit_phrase(canvas)} outfit'
            text = text.replace('full body character,', f'full body character, wearing {outfit},')
            caption = 'kpxsprite ' + text
            metadata[split].append(dict(file_name=name, text=caption))
            counts[f'{split}/{record["action"]}/{record["direction"]}'] += 1
        for split, rows in metadata.items():
            archive.writestr(f'{split}/metadata.jsonl', ''.join(json.dumps(r) + '\n' for r in rows))
        report = dict(total=len(records), train=len(metadata['train']), evaluation=len(metadata['eval']),
                      held_out_bodies=sorted(held_out), counts=dict(counts),
                      native_canvas=32, scale=32, background='white', seed=42,
                      model=MODEL_ID, resolution=RESOLUTION, max_steps=MAX_STEPS)
        archive.writestr('report.json', json.dumps(report, indent=2))
    preview.save(out / 'preview.png')
    digest = hashlib.sha256((out / 'figures-training.zip').read_bytes()).hexdigest()
    archive_b64 = base64.b64encode((out / 'figures-training.zip').read_bytes()).decode()
    cells = notebook_cells(archive_b64, digest, report)
    notebook = dict(nbformat=4, nbformat_minor=5,
                    metadata=dict(colab=dict(name='Kairopixel-FLUX2-Klein-LoRA.ipynb'),
                                  kernelspec=dict(display_name='Python 3', name='python3')),
                    cells=[_cell(source) for source in cells])
    (out / 'Kairopixel-FLUX2-Klein-LoRA.ipynb').write_text(json.dumps(notebook, indent=2))
    (out / 'report.json').write_text(json.dumps(dict(report, sha256=digest), indent=2) + '\n')
    return report


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--outfits', type=Path, help='JSON mapping each body sheet to a garment description')
    args = parser.parse_args()
    outfits = json.loads(args.outfits.read_text()) if args.outfits else None
    print(json.dumps(package(args.source, args.out, outfits), indent=2))
