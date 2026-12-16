"""
In-between tones for the parts of parts.py.

A part is written with a few tones per material: three for cloth, three or four for hair. The
originals paint a material with more, a step apart: of the neighbouring hair cells of Pocket
Academy 3's 114 heads four in ten differ by a small step and three in ten by a large one, and
a top has a median of 12 colours (study/paint.py; docs/pixel-art-study.md, 2.13). `shade`
adds those steps to a part as it is written. For each of the part's ramps (a material's roles,
dark to light) every cell gets a level, the index of its role, which is then moved

  - towards the mean level of its neighbours in the same material by SOFTEN of the
    difference, so that a cell on the border of two tones lands between them, and
  - up at the top of the material and down at its bottom by SLOPE, since the originals
    darken a material downwards,

and rounded to half a level. A half level is painted with the mix of the two roles around it.
Half a level above the lightest role and half a level below the darkest continue the ramp by
half its last step, so a ramp that ends in white gets no highlight and a pale one no heavy
shadow. Cells of other roles (outline, skin, details) are left as they are.

A top's torso (`flat`) gets no slope: Pocket Academy 3 darkens its sleeves downwards, but its
torso is drawn cell by cell, about as bright from the shoulders to the waist from the front,
and the parts write it so (the back's panel is close to each cell's most common tone on the
originals' backs). The slope lit the whole first row (docs/pixel-art-study.md, 2.13).

A ramp written light to dark gets the slope the other way: lighter at the bottom. Pocket
Academy 3 draws its girls' shoes so, a dark upper over a lit toe (on body09 a row of
brightness 34 over one of 156).

SOFTEN and SLOPE were chosen by the originals' shares of small and large steps between
neighbouring hair cells, which study/paint.py prints beside the cast's: without this pass half
of the cast's neighbours were a large step apart and one in six a small one. A steeper slope
(0.6) fits the shares a little better still but reads as a gradient laid over the part.

`rim_lines` colours the outline around hair and hats. Of Pocket Academy 3's 63 standard heads,
40 draw the outline where it closes the hair in a colour of the hair's own, not the face's
outline: a darker shade of the hair's darkest tone (RIM of it in brightness, the median; the
hue within 30 degrees of the hair's on 38 of 43 that have one), so blond hair gets a brown
edge and blue hair a navy one. RIM_LUMA is the 90th percentile of those edges' brightness.
The back view's edge is the front view's colour on 60 of the 63.
"""

from __future__ import annotations
import math

from .engine import parse_color

SOFTEN = 0.2
SLOPE = 0.45
RIM = 0.76        # an edge as a share of its ramp's darkest tone, per channel
RIM_LUMA = 54     # and no brighter than this
_FIRST = 0xE000   # in-between roles are private-use characters, which no part is written with


def _mix(a: str, b: str, share: float) -> str:
    """`a` moved towards `b` by `share` of the way; a negative share moves it away."""
    ca, cb = parse_color(a)[:3], parse_color(b)[:3]
    return '#%02x%02x%02x' % tuple(min(255, max(0, round(x + (y - x) * share))) for x, y in zip(ca, cb))


def _luma(colour: str) -> float:
    r, g, b = parse_color(colour)[:3]
    return 0.299 * r + 0.587 * g + 0.114 * b


def rim_lines(
    rows: tuple[str, ...], ramps: tuple[str, ...], colors: dict[str, str], face: set[str],
) -> tuple[tuple[str, ...], dict[str, str]]:
    """
    `rows` and `colors` with the outline 'o' on the silhouette recoloured where it closes one
    material: a cell whose neighbours (of eight) inside the silhouette are cells of one ramp and
    no cell of `face` takes that ramp's edge colour (see the module text). Other outline cells,
    the face's and those between two materials, keep the outline colour.
    """
    height, width = len(rows), max(map(len, rows), default=0)

    def at(x: int, y: int) -> str:
        return rows[y][x] if 0 <= y < height and 0 <= x < len(rows[y]) else '.'

    edge: dict[str, str] = {}
    grid = [list(row) for row in rows]
    colors = dict(colors)
    for y in range(height):
        for x in range(width):
            if at(x, y) != 'o' or all(at(x + dx, y + dy) != '.' for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                continue
            inside = {at(x + dx, y + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1)} - {'.', 'o'}
            materials = {ramp for ramp in ramps if inside & set(ramp)}
            if inside & face or len(materials) != 1:
                continue
            ramp = materials.pop()
            if ramp not in edge:
                darkest = colors[ramp[0]]
                colour = '#%02x%02x%02x' % tuple(round(v * RIM) for v in parse_color(darkest)[:3])
                if _luma(colour) > RIM_LUMA:
                    colour = '#%02x%02x%02x' % tuple(round(v * RIM_LUMA / _luma(colour)) for v in parse_color(colour)[:3])
                edge[ramp] = chr(_FIRST + len(colors))
                colors[edge[ramp]] = colour
            grid[y][x] = edge[ramp]
    return tuple(''.join(row) for row in grid), colors


def shade(
    rows: tuple[str, ...], ramps: tuple[str, ...], colors: dict[str, str], flat: range = range(0),
) -> tuple[tuple[str, ...], dict[str, str]]:
    """
    `rows` and `colors` with the in-between tones of `ramps` added (see the module text). Cells
    of the first ramp in the columns `flat` get no slope.
    """
    if not ramps:
        return rows, colors
    grid = [list(row) for row in rows]
    colors = dict(colors)
    made: dict[tuple[str, float], str] = {}

    def role(ramp: str, level: float) -> str:
        if level == int(level):
            return ramp[int(level)]
        key = (ramp, level)
        if key not in made:
            if level < 0:
                colour = _mix(colors[ramp[0]], colors[ramp[1]], -0.5)
            elif level > len(ramp) - 1:
                colour = _mix(colors[ramp[-1]], colors[ramp[-2]], -0.5)
            else:
                colour = _mix(colors[ramp[int(level)]], colors[ramp[int(level) + 1]], 0.5)
            made[key] = chr(_FIRST + len(colors))
            colors[made[key]] = colour
        return made[key]

    for ramp in ramps:
        level = {(x, y): ramp.index(ch) for y, row in enumerate(rows) for x, ch in enumerate(row) if ch in ramp}
        if not level:
            continue
        top, bottom = min(y for _, y in level), max(y for _, y in level)
        for (x, y), own in level.items():
            around = [level[p] for p in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)) if p in level]
            value = own + SOFTEN * (sum(around) / len(around) - own) if around else own
            if bottom > top and not (ramp == ramps[0] and x in flat):
                value += SLOPE * (1 - 2 * (y - top) / (bottom - top))
            half = math.floor(value * 2 + 0.5) / 2
            grid[y][x] = role(ramp, min(len(ramp) - 0.5, max(-0.5, half)))
    return tuple(''.join(row) for row in grid), colors
