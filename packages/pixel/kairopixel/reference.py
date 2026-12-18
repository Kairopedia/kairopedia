"""
The reference pieces: what this package copies from Kairosoft sprites cell by cell or row by
row, to score its reading of the originals against them (study/benchmark.py, study/hedge.py).
Nothing of them is shown on the site.

  HEADS, BODIES, LEGS   three heads, three tops and three pairs of legs, transcribed
  REFERENCE_CHARACTERS  the three figures put together from them
  CHAIR_ROWS, CHAIR_COLORS  a swivel chair, transcribed (props.office_chair)
  HEDGE_FENCE, HEDGE_GATE   the outline of a hedge in two sizes (plants.Hedge)

Being copies of game art, they are kept with the rest of it in the private art repository,
mounted at kairosoft-assets/, and not in this one. Where its pixel/ folder is found the
tables are read from it; where the art is not mounted they are empty, and everything that is
drawn for the site works as before, since none of it uses them. `require` is for the code
that cannot go on without one.
"""

from __future__ import annotations
from pathlib import Path
from types import ModuleType

from .figure import Part

REPO_ROOT = Path(__file__).resolve().parents[3]
SOURCE = REPO_ROOT / 'kairosoft-assets/pixel'
MISSING = (f'the reference pieces are not here: {SOURCE.relative_to(REPO_ROOT)}/ is kept with the game art, '
           'which this checkout does not have')


def _load(name: str) -> ModuleType | None:
    path = SOURCE / f'{name}.py'
    if not path.is_file():
        return None
    # Compiled here and not imported, so that no cache is written into the art's folder.
    module = ModuleType(f'{__package__}._{name}')
    module.__file__ = str(path)
    exec(compile(path.read_text(encoding='utf-8'), str(path), 'exec'), module.__dict__)
    return module


_measured = _load('measured')
_props = _load('measured_props')
AVAILABLE = _measured is not None and _props is not None

HEADS: dict[str, Part] = dict(_measured.HEADS) if _measured else {}
BODIES: dict[str, Part] = dict(_measured.BODIES) if _measured else {}
LEGS: dict[str, Part] = dict(_measured.LEGS) if _measured else {}
# The reference characters, as build_character arguments. benchmark.py scores these.
REFERENCE_CHARACTERS: dict[str, dict] = dict(_measured.REFERENCE_CHARACTERS) if _measured else {}

CHAIR_ROWS: tuple[str, ...] = _props.CHAIR_ROWS if _props else ()
CHAIR_COLORS: dict[str, str] = dict(_props.CHAIR_COLORS) if _props else {}
# A hedge's outline, a row at a time: the first and the last column drawn.
HEDGE_FENCE: tuple[tuple[int, int], ...] = _props.HEDGE_FENCE if _props else ()
HEDGE_GATE: tuple[tuple[int, int], ...] = _props.HEDGE_GATE if _props else ()


def require(name: str):
    """The table called `name`, or an error that says where it is kept when it is empty."""
    table = globals()[name]
    if not table:
        raise RuntimeError(MISSING)
    return table
