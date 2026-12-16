"""
How Pocket Academy 3 paints its figures, and how the original cast compares.

replica.py checks what the generator draws around an original outfit: neck, arms, legs, the
clips. It takes the outfit's torso panel, its colours and its head from the original, so it
says nothing about the parts this package draws itself. This module reads those, on the
standing cells of the same outfits and on the game's heads:

  colours   how many visibly different colours a top, the legs, the shoes and a head are
            painted with. Colours closer than NEAR on every channel count as one: the
            originals have many colours a step or two apart.
  tones     a top's cloth split into three tones by brightness: each tone's share of the
            cells, and `run`, the mean number of cells a tone runs along a row before it
            changes. Seen from the front and from behind.
  materials a top's colours split into materials by hue (see `materials`): how many there are
            of three cells or more besides the main cloth (a shirt, a tie, buttons), and the
            main cloth's `lift`, the brightness of its brightest tenth over its median.
  shades    a coloured main cloth by brightness over its median, in the bands of SHADES: each
            band's share of its cells and the median brightness of its line cells. `tones`
            splits all of a top's cloth into three, so where they part moves with the shirt and
            the tie, and a half shade counts as dark on one top and as mid on the next; these
            bands stay put.
  values    the median brightness and saturation of the top, the legs and the shoes.
  steps     how the tone changes from one hair or hat cell to the next, across and down a head:
            the share of neighbours of the same tone, a small step apart (under a quarter of
            the head's range from darkest to lightest) and a large step apart, and the share
            where the second cell is the darker one. shading.py is set by these.

The cast is read the same way, so each line pairs the originals' median and range with the
cast's. The sprite files are not in the repository; see kairo_assets.py.

Usage:
    python3 -m kairopixel.study.paint
"""

from __future__ import annotations
import colorsys
import os
import statistics
from collections import Counter

from .. import parts
from ..character import ORIGINAL_CHARACTERS, figure
from . import kairo_assets as ka
from . import replica

RGB = tuple[int, int, int]
Pixels = dict[tuple[int, int], RGB]
NEAR = 12
SAT, HUE, WHITE = 0.15, 20, 185  # see materials
# Rows of a standing cell, counted up from the floor.
TOP, LEGS, SHOES = range(-12, -6), (-5, -4), (-3, -2)
HEAD_ABOVE = -13  # the neck row; a head is everything above it
# Bands of a main cloth's brightness over its median: the line seams are drawn in, the dark,
# the half shade, the mid tone, the light tones.
SHADES = (('line', 0, 0.52), ('dark', 0.52, 0.72), ('shade', 0.72, 0.92), ('mid', 0.92, 1.08), ('light', 1.08, 99))


def _rgb(colour: str) -> RGB:
    return tuple(int(colour[i:i + 2], 16) for i in (1, 3, 5))


def _luma(c: RGB) -> float:
    return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]


def _saturation(c: RGB) -> float:
    return colorsys.rgb_to_hsv(*(v / 255 for v in c))[1]


def distinct(colours: set[RGB]) -> int:
    """The number of colours left when those within NEAR of a darker one are dropped."""
    kept: list[RGB] = []
    for c in sorted(colours, key=_luma):
        if all(max(abs(a - b) for a, b in zip(c, k)) > NEAR for k in kept):
            kept.append(c)
    return len(kept)


def three_tones(values: list[float]) -> list[float]:
    """
    Centres of three brightness tones (1-D 3-means). It starts from the brightness of each
    third of the cells, so that a couple of white accent pixels do not take a tone to
    themselves.
    """
    ordered = sorted(values)
    centres = [ordered[len(ordered) // 6], ordered[len(ordered) // 2], ordered[5 * len(ordered) // 6]]
    for _ in range(20):
        groups: list[list[float]] = [[], [], []]
        for v in values:
            groups[min(range(3), key=lambda k: abs(v - centres[k]))].append(v)
        centres = [statistics.mean(g) if g else centres[k] for k, g in enumerate(groups)]
    return centres


def tones(cloth: Pixels) -> dict[str, float]:
    """Tone shares and the mean run of the cloth cells of a top (see the module text)."""
    luma = {point: _luma(c) for point, c in cloth.items()}
    centres = three_tones(list(luma.values()))
    tone = {point: min(range(3), key=lambda k: abs(v - centres[k])) for point, v in luma.items()}
    runs = []
    for y in {y for _, y in tone}:
        xs = sorted(x for x, row in tone if row == y)
        n = 1
        for a, b in zip(xs, xs[1:]):
            if b == a + 1 and tone[a, y] == tone[b, y]:
                n += 1
            else:
                runs.append(n)
                n = 1
        runs.append(n)
    shares = [sum(1 for t in tone.values() if t == k) / len(tone) for k in range(3)]
    return {'dark': shares[0], 'mid': shares[1], 'light': shares[2], 'run': statistics.mean(runs)}


def materials(cloth: Pixels) -> list[list[RGB]]:
    """
    The colours of a top's cloth by material, the one with the most cells first. Colours of
    saturation SAT or more are one material while each is within HUE degrees of hue of
    another; the rest are white (brightness WHITE or more) and grey.
    """
    def hue(c: RGB) -> float:
        return colorsys.rgb_to_hsv(*(v / 255 for v in c))[0] * 360

    groups: list[list[RGB]] = []
    for c in sorted((c for c in set(cloth.values()) if _saturation(c) >= SAT), key=hue):
        near = [g for g in groups if any(min(abs(hue(c) - hue(k)), 360 - abs(hue(c) - hue(k))) <= HUE for k in g)]
        if near:
            near[0].append(c)
        else:
            groups.append([c])
    neutral = [c for c in set(cloth.values()) if _saturation(c) < SAT]
    groups += [g for g in ([c for c in neutral if _luma(c) >= WHITE], [c for c in neutral if _luma(c) < WHITE]) if g]
    cells = Counter(cloth.values())
    return sorted(groups, key=lambda g: -sum(cells[c] for c in g))


def read(px: Pixels, kinds: dict[tuple[int, int], str]) -> dict[str, float]:
    """The measures of one standing figure whose pixels have the kinds of replica.kinds."""
    out: dict[str, float] = {}
    for name, rows in (('top', TOP), ('legs', LEGS), ('shoes', SHOES)):
        cloth = {p: c for p, c in px.items() if p[1] in rows and kinds[p] == 'c'}
        if not cloth:
            continue
        out[f'{name} colours'] = distinct(set(cloth.values()))
        out[f'{name} luma'] = statistics.median(_luma(c) for c in cloth.values())
        out[f'{name} sat'] = statistics.median(_saturation(c) for c in cloth.values())
        if name == 'top':
            out |= tones(cloth)
            cells = Counter(cloth.values())
            main, *others = materials(cloth)
            lumas = sorted(_luma(c) for c in cloth.values() if c in main)
            out['lift'] = lumas[int(0.9 * (len(lumas) - 1))] / statistics.median(lumas)
            out['materials'] = sum(1 for g in others if sum(cells[c] for c in g) >= 3)
            if any(_saturation(c) >= SAT for c in main):
                over = [v / statistics.median(lumas) for v in lumas]
                for band, lo, hi in SHADES:
                    out[f'cloth {band}'] = sum(1 for v in over if lo <= v < hi) / len(over)
                if lines := [v for v in over if v < SHADES[0][2]]:
                    out['line luma'] = statistics.median(lines)
    return out


EYE = (113, 66, 64)


def _face(c: RGB) -> bool:
    """A colour of Pocket Academy 3's faces: skin in any of its tones, the mouth, the eyes, the highlight between them."""
    r, g, b = c
    return c in replica.SKIN_KIND or c in replica.MOUTHS or c == EYE or (r >= 235 and g >= 150 and 90 <= b < g)


def steps(px: Pixels, face: set[RGB] | None = None) -> dict[str, list[float]]:
    """
    Differences in level between neighbouring hair or hat cells of a head, across and down.
    The cells are those inside the silhouette's rim that are not face colours; a level is a
    cell's brightness as a share of the way from the darkest of them to the lightest.
    """
    rim = {(x, y) for x, y in px if any(n not in px for n in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)))}
    luma = {p: _luma(c) for p, c in px.items() if p not in rim and not (c in face if face is not None else _face(c))}
    if len(luma) < 12:
        return {'across': [], 'down': []}
    lo, hi = min(luma.values()), max(luma.values())
    level = {p: (v - lo) / max(1, hi - lo) for p, v in luma.items()}
    return {
        'across': [level[x + 1, y] - v for (x, y), v in level.items() if (x + 1, y) in level],
        'down': [level[x, y + 1] - v for (x, y), v in level.items() if (x, y + 1) in level],
    }


def step_shares(values: list[float]) -> tuple[float, float, float, float]:
    """Shares of the same tone, a small step, a large step, and of steps to a darker cell."""
    n = max(1, len(values))
    return (sum(1 for v in values if abs(v) < 0.04) / n, sum(1 for v in values if 0.04 <= abs(v) < 0.25) / n,
            sum(1 for v in values if abs(v) >= 0.25) / n, sum(1 for v in values if v <= -0.04) / n)


def cast_kinds(px: Pixels) -> dict[tuple[int, int], str]:
    """replica.kinds for a figure in this package's own skin and outline colours (a top's own hand line is skin line)."""
    skin = {_rgb(parts.SKIN[k]): 's' for k in 'SsBW'} | {_rgb(parts.FACE[k]): 's' for k in 'pb'} | {_rgb(parts.FACE['n']): 'n'}
    skin |= {_rgb(top.colors['h']): 'n' for top in parts.TOPS.values() if 'h' in top.colors}
    outline = _rgb(parts.OUTLINE)
    return {p: skin.get(c) or ('#' if c == outline else 'c') for p, c in px.items()}


def originals(clip: str) -> dict[str, dict[str, float]]:
    """The 18 trousered and skirted outfits: the school wear the cast is drawn after, not the sports kits, coats and swimwear."""
    out = {}
    for name in ('trousers', 'skirt'):
        for body in replica.members(name):
            px = replica.original(body, None, clip, 0)
            out[body] = read(px, replica.kinds(px, replica.outline_of(body)))
    return out


def cast(view: str) -> tuple[dict[str, dict[str, float]], dict[str, int], dict[str, list[float]]]:
    """The cast's measures, the colours of each of its heads, and the steps of all its heads together."""
    face = {_rgb(parts.SKIN[k]) for k in 'SsBWM'} | {_rgb(v) for v in parts.FACE.values()}
    out, heads = {}, {}
    pooled: dict[str, list[float]] = {'across': [], 'down': []}
    for name, kwargs in ORIGINAL_CHARACTERS.items():
        kw = {k: v for k, v in kwargs.items() if k != 'facing'}
        cell = replica.ours(figure(kw.pop('head'), kw.pop('body'), kw.pop('legs'), **kw), 'stand', view, 0)
        px = {p: tuple(c[:3]) for p, c in cell.items()}
        out[name] = read(px, cast_kinds(px))
        head = {p: c for p, c in px.items() if p[1] < HEAD_ABOVE}
        heads[name] = distinct({c for c in head.values() if c not in face})
        for key, values in steps(head, face).items():
            pooled[key] += values
    return out, heads, pooled


def original_heads() -> tuple[dict[str, int], dict[str, list[float]]]:
    """
    The colours of each of the game's heads that are not skin or mouth (hair, hat, eyes,
    outline), and the steps of all the heads together.
    """
    face = set(replica.SKIN_KIND) | set(replica.MOUTHS)
    out = {}
    pooled: dict[str, list[float]] = {'across': [], 'down': []}
    for name in sorted({f.split('.')[0] for f in os.listdir(ka.ASSETS / 'body') if f.startswith('face')}):
        try:
            px = replica.original(None, name, 'stand_d', 0)
        except (OSError, KeyError, ValueError, IndexError):
            continue  # a sheet without a standing cell
        if px:
            out[name] = distinct({c for c in px.values() if c not in face})
            for key, values in steps(px).items():
                pooled[key] += values
    return out, pooled


def _line(label: str, theirs: list[float], ours: list[float | None], digits: int = 0) -> str:
    """One measure: the originals' median and range, the cast's, then each of the cast ('-' where it has none)."""
    def cell(values: list[float | None]) -> str:
        values = [v for v in values if v is not None]
        return f'{statistics.median(values):6.{digits}f}  ({min(values):.{digits}f}-{max(values):.{digits}f})'
    return f'  {label:16s}{cell(theirs):24s}{cell(ours):24s}' + ' '.join('-' if v is None else f'{v:.{digits}f}' for v in ours)


def run() -> None:
    if not ka.ASSETS.exists():
        raise SystemExit(f'no sprite files at {ka.ASSETS}; see kairo_assets.py')
    front, back = originals('stand_d'), originals('stand_l')
    ours_front, ours_heads, ours_steps = cast('front')
    ours_back, _, _ = cast('back')
    heads, their_steps = original_heads()
    names = ' '.join(ORIGINAL_CHARACTERS)
    print(f"Pocket Academy 3's {len(front)} outfits and {len(heads)} heads against the cast; median (range), "
          f'then each of the cast: {names}')
    print(f'colours (those within {NEAR} per channel count as one):')
    for key in ('top colours', 'legs colours', 'shoes colours'):
        print(_line(key, [r[key] for r in front.values() if key in r], [r[key] for r in ours_front.values() if key in r]))
    print(_line('head colours', list(heads.values()), list(ours_heads.values())))
    print('materials of the top, front:')
    print(_line('others of 3+', [r['materials'] for r in front.values()], [r['materials'] for r in ours_front.values()]))
    print(_line('lift', [r['lift'] for r in front.values()], [r['lift'] for r in ours_front.values()], 2))
    print('a coloured main cloth by brightness over its median, front: share of each band, then the line\'s brightness:')
    for key in [f'cloth {band}' for band, *_ in SHADES] + ['line luma']:
        print(_line(key, [r[key] for r in front.values() if key in r], [r.get(key) for r in ours_front.values()], 2))
    for label, theirs, ours in (('front', front, ours_front), ('back', back, ours_back)):
        print(f'tones of the top, {label}:')
        for key in ('dark', 'mid', 'light', 'run'):
            print(_line(key, [r[key] for r in theirs.values()], [r[key] for r in ours.values()], 2))
    print('steps between neighbouring hair or hat cells: same / small / large, and darker; the originals, then the cast:')
    for key in ('across', 'down'):
        print(f'  {key:16s}' + '    '.join(
            '{:.2f} / {:.2f} / {:.2f}, {:.2f}'.format(*step_shares(group[key])) for group in (their_steps, ours_steps)))
    print('values:')
    for part in ('top', 'legs', 'shoes'):
        print(_line(f'{part} luma', [r[f'{part} luma'] for r in front.values()], [r[f'{part} luma'] for r in ours_front.values()]))
        print(_line(f'{part} sat', [r[f'{part} sat'] for r in front.values()], [r[f'{part} sat'] for r in ours_front.values()], 2))


if __name__ == '__main__':
    run()
