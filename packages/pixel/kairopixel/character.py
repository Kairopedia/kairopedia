"""
The cast and the one-call entry to the figure model.

`figure` makes a Figure (figure.py) from the names of a head, a top and legs (parts.py);
`build_character` draws one beat of it on a canvas. ORIGINAL_CHARACTERS and ORIGINAL_VARIANTS
are sample combinations of the original parts, REFERENCE_CHARACTERS the measured characters
that study/benchmark.py scores; all three are keyword arguments of build_character.
"""

from __future__ import annotations

from .engine import PixelCanvas
from .figure import CLIPS, Figure, Tick
from .reference import REFERENCE_CHARACTERS
from .parts import BODIES, BUILDS, HAIR, HEADS, LEGS, ORIGINAL_CHARACTERS, ORIGINAL_VARIANTS, POSES, TOPS, Head, Outfit

__all__ = [
    'BODIES', 'BUILDS', 'CLIPS', 'HAIR', 'HEADS', 'LEGS', 'ORIGINAL_CHARACTERS', 'ORIGINAL_VARIANTS', 'POSES',
    'REFERENCE_CHARACTERS', 'TOPS', 'build_character', 'figure',
]


def figure(
    head: str,
    body: str,
    legs: str,
    *,
    head_colors: dict[str, str] | None = None,
    body_colors: dict[str, str] | None = None,
    legs_colors: dict[str, str] | None = None,
    skin: dict[str, str] | None = None,
    outline: str | None = None,
    build: str = 'regular',
) -> Figure:
    """
    A figure with a head of HEADS, a top of BODIES and legs of LEGS. `*_colors` override a
    part's colour roles, `skin` overrides the skin tones, and `outline` gives all parts one
    outline colour. `build` is one of BUILDS.
    """
    if build not in BUILDS:
        raise ValueError(f'unknown build {build!r}')
    return Figure(Head(head, head_colors, skin, outline), Outfit(body, legs, build, body_colors, legs_colors, skin, outline))


def build_character(
    head: str,
    body: str,
    legs: str,
    *,
    facing: str = 'right',
    seated: bool = False,
    floor_shadow: bool = True,
    pose: str = 'stand',
    view: str = 'front',
    **figure_kwargs,
) -> PixelCanvas:
    """
    One beat of a figure (see `figure` for the other arguments): a pose of POSES, standing or
    seated, seen from the front or the back. In a back view, facing 'left' means towards the
    upper left. A seated figure in front view is what shows above a desk; in back view it
    is Pocket Academy 3's figure at a desk, the near arm on the desk and the legs hanging
    (scene.SEAT_X and SEAT_ROW place it on a seat). `floor_shadow` draws the band under a standing figure's feet; without it, legs
    drawn on Pocket Academy 3's shadow (parts.SHADOWS) end on the shoes, as its sprites do.
    """
    return figure(head, body, legs, **figure_kwargs).draw(Tick(pose, seated), view, facing, band=floor_shadow)[0]
