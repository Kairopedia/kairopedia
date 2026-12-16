"""
How Pocket Academy 3 chooses the colours of a piece of furniture, read off the pieces that
study/furniture.py rebuilds: each role's colour there is the game's own.

  values  How bright a rim, a face or a line is, as a share of the piece's main surface: the
          middle of the pieces, and the range. The layouts' TONES are built on these.
  tone()  For those parts, where they are of the surface's own material (a hue within HUE
          degrees of it), furniture.tone gets the surface's colour and how bright the part is,
          and has to find its hue and saturation. The error is the mean difference per
          channel, beside that of the surface's colour merely dimmed.
  light   Which of two parts the game paints lighter: the face towards the lower right or the
          one towards the lower left, a leg in the open or the one under the piece.
  shadow  The shadow's brightness and saturation as shares of the floor's under it, where the
          room's base image shows that floor.

Usage:
    python3 -m kairopixel.study.tones
"""

from __future__ import annotations
import colorsys
from collections import Counter, defaultdict
from statistics import median

from PIL import Image

from ..furniture import Box, SwivelChair, Table, tone
from . import kairo_assets as ka
from .furniture import CASES, Case, fit_colours, laid, piece, things

HUE = 30
SURFACE = {'Table': 'top', 'Box': 'face_r'}  # the role of the main surface; a chair's is its seat's top


def hsv(colour) -> tuple[float, float, float]:
    h, s, v = colorsys.rgb_to_hsv(colour[0] / 255, colour[1] / 255, colour[2] / 255)
    return h * 360, s, v


def same_material(colour, surface) -> bool:
    (h, s, _), (h0, s0, _) = hsv(colour), hsv(surface)
    return s >= 0.15 and s0 >= 0.15 and abs((h - h0 + 180) % 360 - 180) <= HUE


def part(case: Case, role: str) -> str | None:
    """The kind of part a role is, for the roles that mean the same on every piece."""
    if role.startswith(('rim', 'seat_rim', 'back_rim')):
        return 'rim'
    if role.startswith(('face1_l', 'face_l')) or role in ('seat_face_o', 'seat_face_i', 'seat_face'):
        return 'face, lower left'
    if role.startswith(('face1_r', 'face_r', 'seat_face_r')):
        return 'face, lower right'
    table = isinstance(case.table, Table)
    if role.startswith(('corner_', 'seat_back', 'back_line_top', 'seat_line_back')) or (table and role == 'back'):
        return 'line, far edge'
    if role.startswith(('line', 'side', 'seat_line', 'seat_side', 'back_line_l', 'back_line_r')):
        return 'line, near edge'
    return None


def floor_under(case: Case, points: list[tuple[int, int]]):
    """The room's floor colour under these pixels of the piece, if the room's base shows it."""
    if case.flipped:
        return None
    names = ka.read_list('chip', 'img.inf')
    keys = [k for k in ka.read_clip('chip', case.room).frame(0) if k.image >= 0]
    base, key = keys[0], keys[case.piece]
    if key.mirrored or base.mirrored:
        return None
    x, y, w, h = key.source
    box = ka.read_sheet('chip', names[key.image][0]).crop((x, y, x + w, y + h)).getbbox()
    bx, by, bw, bh = base.source
    sheet = ka.read_sheet('chip', names[base.image][0])
    seen = Counter()
    for px, py in points:
        fx = key.at[0] + box[0] + px - base.at[0]
        fy = key.at[1] + box[1] + py - base.at[1]
        if 0 <= fx < bw and 0 <= fy < bh and sheet.getpixel((bx + fx, by + fy))[3] == 255:
            seen[sheet.getpixel((bx + fx, by + fy))] += 1
    return seen.most_common(1)[0][0] if seen else None


def shade(colour, floor) -> tuple[float, float]:
    """The shadow's brightness and saturation as shares of the floor's."""
    (_, s, v), (_, s0, v0) = hsv(colour), hsv(floor)
    return v / v0, (s / s0 if s0 >= 0.08 else 1.0)


def main() -> None:
    if not ka.ASSETS.exists():
        raise SystemExit(f'no sprite files at {ka.ASSETS}; see kairo_assets.py')
    shares = defaultdict(list)                  # kind of part -> each piece's brightness there
    errors = defaultdict(lambda: [0.0, 0.0, 0])  # kind of part -> tone()'s error, plain dimming's, pixels
    lighter = defaultdict(Counter)
    shadows = []
    for name, case in CASES.items():
        if isinstance(case.table, Table) and case.table.foot == 'none':
            continue  # a counter's top is another material than its faces: nothing here to compare them by
        original = piece(case)
        skip = things(case, original)
        layout = laid(case)
        col = fit_colours(layout, original, skip)
        count = Counter(role for p, role in layout.items() if p in original and p not in skip)
        surface = col[SURFACE.get(type(case.table).__name__, 'seat_top')]
        v0 = hsv(surface)[2]
        mean = defaultdict(list)
        for role, c in col.items():
            kind = part(case, role)
            if not kind or c == surface or not same_material(c, surface):
                continue
            value = hsv(c)[2] / v0
            flat = tuple(round(ch * value) for ch in surface[:3])
            found = errors[kind.split(',')[0]]
            found[0] += count[role] * sum(abs(a - b) for a, b in zip(tone(surface, value)[:3], c[:3])) / 3
            found[1] += count[role] * sum(abs(a - b) for a, b in zip(flat, c[:3])) / 3
            found[2] += count[role]
            mean[kind].append(value)
        for kind, values in mean.items():
            shares[kind].append(sum(values) / len(values))
        pairs = []
        if 'face, lower right' in mean and 'face, lower left' in mean:
            pairs.append(('the face towards the lower right, against the one towards the lower left',
                          max(mean['face, lower right']), max(mean['face, lower left'])))
        if 'leg_pipe_lit' in col and 'leg_pipe' in col:
            pairs.append(('a leg in the open, against the leg under the piece', hsv(col['leg_pipe_lit'])[2], hsv(col['leg_pipe'])[2]))
        if 'caster_lit' in col:
            pairs.append(('the right caster, against the left', hsv(col['caster_lit'])[2], hsv(col['caster'])[2]))
        for label, x, y in pairs:
            lighter[label]['lighter' if x > y + 0.02 else 'darker' if x < y - 0.02 else 'alike'] += 1
        if 'shadow' in col and col['shadow'][3] == 255:
            floor = floor_under(case, [p for p, role in layout.items() if role == 'shadow' and p in original])
            if floor and floor != col['shadow']:   # where they are equal the base shows no bare floor there
                shadows.append((name, floor, col['shadow'], *shade(col['shadow'], floor)))

    print(f'{"part":22s}{"pieces":>7s}{"middle":>8s}{"from":>7s}{"to":>7s}   brightness, as a share of the main surface')
    for kind, values in sorted(shares.items(), key=lambda kv: -median(kv[1])):
        print(f'{kind:22s}{len(values):7d}{median(values):8.2f}{min(values):7.2f}{max(values):7.2f}')
    print()
    print(f'{"part":22s}{"pixels":>7s}{"tone()":>8s}{"dimmed":>8s}   mean difference per channel from the game\'s colour')
    for kind, (ours, dimmed, n) in errors.items():
        print(f'{kind:22s}{n:7d}{ours / n:8.1f}{dimmed / n:8.1f}')
    ours, dimmed, n = (sum(e[k] for e in errors.values()) for k in range(3))
    print(f'{"all":22s}{n:7d}{ours / n:8.1f}{dimmed / n:8.1f}')
    print()
    for label, seen in lighter.items():
        print(f'{label}: ' + ', '.join(f'{k} on {v}' for k, v in seen.most_common()))
    print()
    print(f'{"shadow":22s}{"brightness":>11s}{"saturation":>11s}   as shares of the floor under it')
    for name, floor, colour, v, sat in shadows:
        print(f'{name:22s}{v:11.2f}{sat:11.2f}   {colour[:3]} on {floor[:3]}')
    if shadows:
        print(f'{"middle":22s}{median(s[3] for s in shadows):11.2f}{median(s[4] for s in shadows):11.2f}')


if __name__ == '__main__':
    main()
