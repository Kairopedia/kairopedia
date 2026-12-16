"""
One-to-one check of the figure generator against Pocket Academy 3's own sprites.

For each outfit of a group the generator rebuilds the same figure and every beat is compared
with the original, pixel by pixel. Taken from the original are only what a figure is made of:
its head cells, its colours, and the torso panel of its standing cell (the pixels between the
arms). The generator draws the rest: neck, shoulders, arms and hands in every pose, the
walking and airborne torsos, the legs and shoes, where the head goes, and the clips. So a
pixel that differs is something the generator draws differently from the original.

Pixels are compared by kind, not by colour, since each outfit shades its cloth its own way:
  #  the outfit's outline colour      s  skin      n  the red-brown line that closes skin
  c  anything else (cloth, shoes)     =  the shadow on the floor (rows -1 and 0)

Three numbers per beat, as a mean per figure:
  shape    pixels one figure has and the other has not;
  kind     pixels both have, of different kinds, where at least seven in ten outfits of the
           group agree on the kind: the structure the outfits share;
  own      the same where the outfits differ among themselves (a fold, a pocket): the
           generator reuses the standing panel there, the originals redraw it.
The shadow counts by shape only: a pixel there or not (its grey differs a little from outfit
to outfit).

The sprite files are not in the repository; see kairo_assets.py.

Usage:
    python3 -m kairopixel.study.replica                  the table, and a sheet for one outfit
    python3 -m kairopixel.study.replica --show BEAT      the shared structure beside ours, as text
    python3 -m kairopixel.study.replica --group skirt
"""

from __future__ import annotations
import argparse
from collections import Counter
from dataclasses import replace
from functools import cache
from pathlib import Path
from PIL import Image, ImageDraw

from .. import parts
from ..figure import CLIPS, Cell, Figure
from ..parts import Outfit, Top, _assemble_top
from . import kairo_assets as ka
from .native_grid import CACHE

Point = tuple[int, int]
SIZE, ORIGIN = (48, 56), (24, 44)
FACE = 'face_man00'
# Pocket Academy 3's skin tones, lightest first, and the red-brown that closes skin.
SKIN = {'S': '#fed99e', 'p': '#ffbc8c', 'b': '#ef9769', 'W': '#fdf7d5', 'n': '#984536'}
MOUTHS = ((255, 79, 72), (255, 59, 72))  # the mouth of a front and of a back head
SKIN_KIND = {(254, 217, 158): 's', (254, 222, 161): 's', (255, 188, 140): 's', (239, 151, 105): 's', (152, 69, 54): 'n'} | {
    # The bare arms and legs of the sports kits (body36, body39) and the swimmer (body25) are
    # painted in tones of their own, a few steps off those, with lighter highlights; the kits
    # close their bare arms in a dark brown line where the other outfits draw the red-brown.
    c: 's' for c in ((252, 220, 159), (253, 216, 156), (253, 186, 138), (237, 149, 105), (253, 247, 213),
                     (254, 235, 188), (255, 202, 148), (241, 157, 110))
} | {(82, 47, 35): 'n'}
# Outfits that outline some cells in a colour other than their standing cell's (outline_of):
# the sports kits their backs walking in the dark grey they draw the line between the legs in,
# and the run's bent arm across the torso in a near black closing its lower edge (body41 its
# high-top shoes in a grey of their own), and body46 its moving cells in the head's outline colour.
KIT_LINES = ((49, 40, 40), (30, 22, 22))
MORE_OUTLINES = {
    'body34': KIT_LINES, 'body36': KIT_LINES, 'body39': KIT_LINES,
    'body41': KIT_LINES + ((39, 39, 39),), 'body46': ((41, 14, 9), (49, 40, 40)),
}
# (the original's clip, tick), (our clip, view, beat), a name
BEATS = (
    (('stand_d', 0), ('stand', 'front', 0), 'stand'),
    (('stand_d', 1), ('stand', 'front', 1), 'breath'),
    (('walk_d', 1), ('walk', 'front', 1), 'walk-1'),
    (('walk_d', 3), ('walk', 'front', 3), 'walk-3'),
    (('run', 1), ('run', 'front', 1), 'run-1'),
    (('run', 3), ('run', 'front', 3), 'run-3'),
    (('stand_l', 0), ('stand', 'back', 0), 'back'),
    # Seen from behind the originals play the step first: their tick 3 is the stride.
    (('walk_l', 3), ('walk', 'back', 1), 'back-walk-1'),
    (('walk_l', 1), ('walk', 'back', 3), 'back-walk-3'),
    # At a desk, seen from behind: the original's origin is a standing figure's, as ours.
    (('sit_l', 0), ('sit', 'back', 0), 'sit'),
    # Looking around: the standing cell under the head cell mirrored about the origin.
    (('kyoro_d', 0), ('look', 'front', 0), 'look'),
    (('kyoro_l', 0), ('look', 'back', 0), 'back-look'),
)
# The groups: outfits whose standing cells have one silhouette, and the legs, the build and the
# options of a top (parts.Top) of ours that they are rebuilt with. Of the 52 outfits that have
# all the beats, 25 share their silhouette with another, in five groups (groups(), by index):
#   trousers  11 school outfits in trousers
#   skirt     7 in skirts
#   coat      a hem at the knee: body15, a jacket over shorts and knee socks, and body28, a lab
#             coat over trousers
#   trunks    body25 in swimming trunks, body53 in a one-piece suit
# The fifth, body36 and body39, two football kits, with body46, a band uniform in gloves and
# white trousers, mixes two garments; named instead:
#   kits      the four football kits (short square sleeves, shorts, bare knees), whose standing
#             cells differ by a few pixels of collar and shoe: body34, body36, body39, body41
GROUPS = {
    'trousers': (0, 'chinos-sneakers', 'regular', {}),
    'skirt': (1, 'skirt-socks', 'regular', {'slope': True, 'hand': 2}),
    'kits': (('body34', 'body36', 'body39', 'body41'), 'kit-shorts', 'regular', {'sleeves': 'short', 'square': True}),
    'coat': (3, 'shorts-socks', 'regular', {'slope': True, 'hand': 2}),
    'trunks': (4, 'chinos-sneakers', 'regular', {'hand': 2}),
}


def _lum(colour: tuple[int, ...]) -> float:
    return 0.299 * colour[0] + 0.587 * colour[1] + 0.114 * colour[2]


def _hex(colour: tuple[int, ...]) -> str:
    return '#%02x%02x%02x' % tuple(colour[:3])


@cache
def original(body: str | None, face: str | None, clip: str, tick: int) -> dict[Point, tuple[int, int, int]]:
    """One tick of an original figure (or of its body or its head alone), from the clip's origin."""
    image = ka.Figures(body=body, face=face).draw(ka.read_clip('body', clip), tick, SIZE, ORIGIN)
    return {
        (x - ORIGIN[0], y - ORIGIN[1]): image.getpixel((x, y))[:3]
        for x in range(SIZE[0]) for y in range(SIZE[1]) if image.getpixel((x, y))[3]
    }


@cache
def outline_of(body: str) -> tuple[int, int, int]:
    """
    An outfit's outline colour: the most frequent dark colour of its standing cell. A deep red
    is cloth (body53's suit has more pixels of it than of its outline), so no channel of the
    outline is over 80.
    """
    counts = Counter(c for (_, y), c in original(body, None, 'stand_d', 0).items() if y < -1 and c not in SKIN_KIND)
    return min(counts, key=lambda c: (_lum(c) > 70 or max(c) > 80, -counts[c]))


def kinds(pixels: dict[Point, tuple[int, ...]], outline: tuple[int, int, int], body: str | None = None) -> dict[Point, str]:
    """The kind of each pixel (see the module text); `body` adds that outfit's MORE_OUTLINES."""
    lines = (outline,) + MORE_OUTLINES.get(body, ())

    def kind(point: Point, colour: tuple[int, ...]) -> str:
        colour = tuple(colour[:3])
        if point[1] >= -1:
            return '='
        return SKIN_KIND.get(colour) or ('#' if colour in lines else 'c')
    return {point: kind(point, colour) for point, colour in pixels.items()}


@cache
def groups() -> list[list[str]]:
    """Outfits that have every cell, grouped by the silhouette of the standing cell, largest group first."""
    found: dict[frozenset, list[str]] = {}
    for path in sorted((ka.ASSETS / 'body').glob('body[0-9][0-9].png')):
        try:
            cells = [original(path.stem, None, clip, tick) for (clip, tick), _, _ in BEATS]
        except Exception:
            continue
        if all(cells):
            found.setdefault(frozenset(cells[0]), []).append(path.stem)
    return sorted(found.values(), key=len, reverse=True)


def members(group_name: str) -> tuple[str, ...]:
    """A group's outfits: one of groups() by index, or named."""
    index = GROUPS[group_name][0]
    return tuple(groups()[index] if isinstance(index, int) else index)


@cache
def shared(group: tuple[str, ...], clip: str, tick: int) -> dict[Point, str]:
    """The kind at least seven in ten of the group's body cells have at a pixel ('.' for none)."""
    maps = [kinds(original(body, None, clip, tick), outline_of(body), body) for body in group]
    out = {}
    for point in set().union(*maps):
        kind, n = Counter(m.get(point, '.') for m in maps).most_common(1)[0]
        if n >= 0.7 * len(maps):
            out[point] = kind
    return out


class OriginalHead:
    """
    The original's head cells, placed by the rules the generator places its own heads by, so
    that where a head sits on a body is checked too. Front: the mouth at -1 and 0, two rows
    above the cell's last row. Back: parts.back_head_axis, on the same rows.
    """

    def cell(self, view: str = 'front') -> Cell:
        sheet = ka.read_sheet('body', FACE)
        x0 = 32 if view == 'back' else 0
        pixels = {(x, y): sheet.getpixel((x0 + x, y)) for x in range(32) for y in range(32) if sheet.getpixel((x0 + x, y))[3]}
        mouth = min(y for (x, y), c in pixels.items() if c[:3] in MOUTHS)
        if view == 'front':
            left = min(x for (x, y), c in pixels.items() if y == mouth and c[:3] in MOUTHS)
            # The sheet's cells face left: the mouth's left pixel goes to 0, its right one to -1.
            return Cell({(left - x, y - mouth - 2): c for (x, y), c in pixels.items()})
        rows = [[x for (x, y) in pixels if y == row] for row in range(mouth - 5, mouth + 1)]
        axis = parts.back_head_axis(min(rows[-1]), min(max(r) for r in rows[:3]))
        return Cell({(x - axis - 1, y - mouth - 2): c for (x, y), c in pixels.items()}).mirrored()


def rebuild(body: str, legs: str, build: str = 'regular', options: dict | None = None) -> Figure:
    """The generator's figure for an original outfit (see the module text for what is taken over)."""
    options = options or {}
    cell = original(body, None, 'stand_d', 0)
    outline = outline_of(body)
    # Where the generator puts each panel cell: draw a top whose panel cells each have a colour of their own.
    marks = [[chr(0x100 + 7 * r + k) for k in range(7)] for r in range(7)]
    probe = Top(
        colors={'l': '#010101', 'm': '#020202', 'd': '#030303'}
        | {marks[r][k]: '#%02x%02x%02x' % (1 + r, 1 + k, 200) for r in range(7) for k in range(7)},
        panel=tuple((''.join(m[0:2]), ''.join(m[2:5]), ''.join(m[5:7])) for m in marks),
        **options,
    )
    parts.TOPS['replica-probe'] = probe
    parts.BODIES['replica-probe'] = _assemble_top(probe)
    drawn = Outfit('replica-probe', legs, build).cell('stand', 'front').mirrored().pixels
    place = {(c[0] - 1, c[1] - 1): point for point, c in drawn.items() if c[2] == 200 and c[0] <= 7 and c[1] <= 7}
    pool = iter('ABCDFGHJKLMNOPQRTUVXYZ0123456789acefghijkqrtuvwxyz')  # not the skin's roles
    roles: dict[tuple[int, int, int], str] = {outline: 'o'} | {tuple(int(v[i:i + 2], 16) for i in (1, 3, 5)): k for k, v in SKIN.items()}

    def role(colour: tuple[int, int, int]) -> str:
        if colour not in roles:
            roles[colour] = next(pool)
        return roles[colour]

    rows = [[role(cell[place[r, k]]) if place.get((r, k)) in cell else 'm' for k in range(7)] for r in range(7)]
    xs = sorted({x for x, _ in place.values()})
    ys = sorted({y for _, y in place.values()})
    # Sleeves: the tones of the original's wide arm, beside the panel.
    arm = sorted(
        {cell[x, y] for x in (xs[-1] + 2, xs[-1] + 3) for y in ys[:4] if (x, y) in cell and cell[x, y] != outline and cell[x, y] not in SKIN_KIND},
        key=_lum, reverse=True,
    ) or [cell[xs[0], ys[0]]]
    # The hand line: the skin line the original draws most (the kits' dark brown, else the red-brown).
    skin_lines = Counter(c for c in cell.values() if SKIN_KIND.get(c) == 'n')
    hand = {'h': _hex(skin_lines.most_common(1)[0][0])} if skin_lines else {}
    top = Top(
        colors={'l': _hex(arm[0]), 'm': _hex(arm[len(arm) // 2]), 'd': _hex(arm[-1]), 'v': _hex(arm[-1])}
        | hand
        | {r: _hex(c) for c, r in roles.items() if r != 'o' and r not in SKIN},
        panel=tuple((''.join(r[0:2]), ''.join(r[2:5]), ''.join(r[5:7])) for r in rows),
        ramps=(),  # the original's own colours, without the in-between tones of shading.py
        **options,
    )
    name = f'replica-{body}'
    parts.TOPS[name] = top
    parts.BODIES[name] = _assemble_top(top)
    # Legs: the generator's shapes in the original's colours: trousers or a skirt on the legs
    # part's first two rows, socks on the row above the shoes, the shoes.
    ours = parts.LEGS[legs]
    first = -len(ours.rows) if ours.sole else -1 - len(ours.rows)

    lines = (outline,) + MORE_OUTLINES.get(body, ())

    def tones_on(rows: tuple[int, ...]) -> list[tuple[int, int, int]]:
        return sorted({c for (x, y), c in cell.items() if y in rows and c not in lines and c not in SKIN_KIND}, key=_lum)

    # Bare feet (body25) are drawn in the skin's tones.
    cloth, shoe = tones_on((first, first + 1)), tones_on((-3, -2)) or [(255, 188, 140), (254, 217, 158)]
    tones = {'q': cloth[0], 'Q': cloth[-1], 'D': cloth[-1], 'd': cloth[0], 'x': shoe[0], 'X': shoe[-1], 'k': shoe[0], 'K': shoe[-1], 'u': shoe[-1]}
    if 'W' in ours.colors and (socks := tones_on((-4,))):
        tones |= {'W': socks[-1], 'w': socks[0]}
    if 'C' in ours.colors:
        # kit-shorts: the shorts, the socks on the row over the shoes and the shoes, each in the
        # two colours the original draws most on its rows; the lines that part them, and the
        # top's seam reaching the shorts, are a pixel or two.
        for (dark, light), rows in ((('q', 'Q'), (first, first + 1)), (('c', 'C'), (-3,)), (('k', 'K'), (-2,))):
            counts = Counter(c for (x, y), c in cell.items() if y in rows and c not in lines and c not in SKIN_KIND)
            if counts:
                pair = sorted((c for c, _ in counts.most_common(2)), key=_lum)
                tones |= {dark: pair[0], light: pair[-1]}
    parts.LEGS[name] = replace(ours, colors=ours.colors | {k: _hex(v) for k, v in tones.items() if k in ours.colors}, ramps=())
    # The original's skin over the face roles our parts carry; its highlight 'W' only where a
    # part has no 'W' of its own (our skirts' and shorts' socks).
    over = {k: v for k, v in SKIN.items() if k != 'W'}
    return Figure(OriginalHead(), Outfit(name, name, build, outline=_hex(outline), top_colors=over, legs_colors=over, skin=SKIN))


def ours(figure: Figure, clip: str, view: str, beat: int) -> dict[Point, tuple[int, ...]]:
    cell = figure.cell(CLIPS[clip][beat], view, 'left')
    return dict(cell.pixels) | dict(cell.band)


def compare(body: str, legs: str, build: str, options: dict, group: tuple[str, ...]) -> list[tuple[int, int, int]]:
    """(shape, kind, own) for each beat of one outfit."""
    figure, outline = rebuild(body, legs, build, options), outline_of(body)
    out = []
    for (clip, tick), (our_clip, view, beat), _ in BEATS:
        a = kinds(original(body, FACE, clip, tick), outline, body)
        b = kinds(ours(figure, our_clip, view, beat), outline, body)
        agreed = shared(group, clip, tick)
        head = set(original(None, FACE, clip, tick))
        shape = kind = own = 0
        for point in set(a) | set(b):
            if (point in a) != (point in b):
                shape += 1
            elif a[point] != b[point]:
                if point in head or agreed.get(point) == a[point]:
                    kind += 1
                else:
                    own += 1
        out.append((shape, kind, own))
    return out


def table(group_name: str) -> list[tuple[int, int, int]]:
    _, legs, build, options = GROUPS[group_name]
    group = members(group_name)
    totals = [[0, 0, 0] for _ in BEATS]
    for body in group:
        for n, numbers in enumerate(compare(body, legs, build, options, group)):
            for k in range(3):
                totals[n][k] += numbers[k]
    print(f'{group_name}: {len(group)} outfits ({" ".join(group)}); differing pixels per figure, of about 270')
    print(f'  {"beat":14s}{"shape":>7s}{"kind":>7s}{"own":>7s}')
    for (_, _, name), row in zip(BEATS, totals):
        print(f'  {name:14s}' + ''.join(f'{v / len(group):7.1f}' for v in row))
    mean = [sum(row[k] for row in totals) / len(group) / len(BEATS) for k in range(3)]
    print(f'  {"mean":14s}' + ''.join(f'{v:7.1f}' for v in mean))
    return totals


def show(group_name: str, beat_name: str, body: str | None) -> None:
    """The group's shared structure of a beat (or one outfit's kinds), ours, and where they differ."""
    _, legs, build, options = GROUPS[group_name]
    group = members(group_name)
    (clip, tick), (our_clip, view, beat), _ = next(b for b in BEATS if b[2] == beat_name)
    sample = body or group[0]
    theirs = kinds(original(body, None, clip, tick), outline_of(body), body) if body else shared(group, clip, tick)
    figure = rebuild(sample, legs, build, options)
    cell = figure.outfit.cell(CLIPS[our_clip][beat].pose, view, CLIPS[our_clip][beat].seated)
    if CLIPS[our_clip][beat].breathe:
        cell = cell.breathing()
    mine = kinds(dict(cell.mirrored().pixels) | dict(cell.mirrored().band), outline_of(sample), sample)
    points = set(theirs) | set(mine)
    ys = [y for _, y in points]
    print(f'{beat_name}: {"the shared structure" if not body else body} | ours (body cell only) | ! differs, ? the outfits differ among themselves')
    ruler = ''.join('0' if x == 0 else '|' if x % 5 == 0 else ' ' for x in range(-11, 11))
    print(f'     {ruler}  {ruler}')
    for y in range(min(ys), max(ys) + 1):
        def mark(x: int) -> str:
            a, b = theirs.get((x, y)), mine.get((x, y), '.')
            if a is None:
                return '?' if not body else ('!' if b != '.' else '.')
            return '.' if a == b or y >= -1 else '!'
        row = lambda m, blank: ''.join(m.get((x, y), blank) for x in range(-11, 11))
        print(f'{y:4d} {row(theirs, "?" if not body else ".")}  {row(mine, ".")}  {"".join(mark(x) for x in range(-11, 11))}')


def sheet(body: str, legs: str, build: str, options: dict, out: Path, scale: int = 6) -> None:
    """The original (top), the rebuilt figure (middle) and where they differ (bottom), beat by beat."""
    figure, outline = rebuild(body, legs, build, options), outline_of(body)
    w, h, ox, oy = 28, 34, 14, 31
    paper = (196, 160, 116, 255)

    def tile(pixels: dict[Point, tuple[int, ...]], label: str) -> Image.Image:
        image = Image.new('RGBA', (w, h), paper)
        for (x, y), colour in pixels.items():
            if 0 <= x + ox < w and 0 <= y + oy < h:
                image.putpixel((x + ox, y + oy), tuple(colour[:3]) + (255,))
        image = image.resize((w * scale, h * scale), Image.NEAREST)
        ImageDraw.Draw(image).text((3, 2), label, fill=(0, 0, 0, 255))
        return image.convert('RGB')

    page = Image.new('RGB', (len(BEATS) * (w * scale + 3), 3 * (h * scale + 3)), (255, 255, 255))
    for n, ((clip, tick), (our_clip, view, beat), name) in enumerate(BEATS):
        a, b = original(body, FACE, clip, tick), ours(figure, our_clip, view, beat)
        ka_, kb = kinds(a, outline, body), kinds(b, outline, body)
        diff = {}
        for point in set(a) | set(b):
            if point not in b:
                diff[point] = (40, 90, 255)      # the original has a pixel, ours has none
            elif point not in a:
                diff[point] = (255, 40, 40)      # ours has a pixel too many
            elif ka_[point] != kb[point]:
                diff[point] = (255, 200, 0)      # another kind
            else:
                diff[point] = (215, 215, 215) if point[1] >= -1 else (235, 235, 235)
        for row, (pixels, label) in enumerate(((a, f'{body} {name}'), (b, 'rebuilt'), (diff, 'blue missing, red extra'))):
            page.paste(tile(pixels, label), (n * (w * scale + 3), row * (h * scale + 3)))
    out.parent.mkdir(parents=True, exist_ok=True)
    page.save(out)
    print(f'sheet: {out}')


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--group', choices=sorted(GROUPS), default=None)
    parser.add_argument('--show', metavar='BEAT', choices=[b[2] for b in BEATS])
    parser.add_argument('--body', help='one outfit, e.g. body03, for --show and the sheet')
    parser.add_argument('--out', type=Path, default=CACHE / '_assets' / 'replica.png')
    args = parser.parse_args()
    if not ka.ASSETS.exists():
        raise SystemExit(f'no sprite files at {ka.ASSETS}; see kairo_assets.py')
    names = [args.group] if args.group else list(GROUPS)
    if args.show:
        show(names[0], args.show, args.body)
        return
    for name in names:
        table(name)
    _, legs, build, options = GROUPS[names[0]]
    group = members(names[0])
    sheet(args.body or group[min(3, len(group) - 1)], legs, build, options, args.out)


if __name__ == '__main__':
    main()
