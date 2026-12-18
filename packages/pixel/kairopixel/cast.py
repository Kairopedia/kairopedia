"""
More figures for the site, put together from the original parts (parts.py): candidates to choose from.

No colour here is new. A candidate is a head, a top and legs of the original parts, in a hair family
of HAIR and in cloth colours the package already has: the parts' own, the site's house colours
(generate.py) and the two ramps of parts.ORIGINAL_CHARACTERS. A hat needs four tones and a cloth
ramp has three, so a hat is recoloured only in a hair family's four. The three figures the site
shows already (generate.GUIDE_WRITER, LIBRARIAN, EXPLORER) and the samples of
parts.ORIGINAL_CHARACTERS are not repeated.

  FIRST   24 figures of the parts the package had before, each chosen by hand
  SECOND  24 figures that each wear something of the second set of parts (docs/pixel-art-study.md
          2.28): its ten heads, five hair families, six tops and two legs; chosen by hand too
  MIXED   952 more, put together by rule (see `mixed`): every head, hair family, top and legs in
          turn, paired the way Pocket Academy 3 pairs them
  STYLED  144 by the same rule with the 36 heads of the third, fourth and fifth sets (2.29 to 2.31), four of each

The faces are the same in all of them: the original heads share one face, and differ in their
hair or hat, glasses or beard. What tells two figures apart at the size of the site's mark is that.

Usage:
    python3 -m kairopixel.cast                      sheets of the groups, the figures numbered and their heads alone below
    python3 -m kairopixel.cast export [--out DIR]   every candidate in every action and direction, one image each
                               [--group mixed]      only one group's (first, second, mixed, styled; repeatable)

The export is laid out as study/dataset.py lays out its figures of the game, so the two can be used
together: native/<id>.png, a tight crop at 1x on a transparent ground with the shadow under the
feet, and native/<id>.txt, its caption; metadata.jsonl (file_name, text), selection.jsonl (what
each image is: the candidate, its parts and colours, the action, the beat, the direction, where
the figure's origin lies), inventory.jsonl (those and what was left out, with the reason),
report.json and preview.png. An id is <candidate>-<action>-<beat>-<direction>.

  actions     the clips of figure.CLIPS: stand, walk, run, wave, cheer, look, sit, type, sit-look
  directions  down-left and down-right are the front view, up-left and up-right the view from
              behind. The game draws its run from the front only, and a figure at a desk is whole
              only from behind (from the front it is what shows above the desk), so those are the
              directions they are exported in.
  duplicates  a beat whose pixels equal an earlier beat's of the same candidate, action and
              direction is left out (a walk's two standing beats).
"""

from __future__ import annotations
import argparse
import hashlib
import json
from collections import Counter
from pathlib import Path

from .character import build_character, figure
from .engine import PixelCanvas
from .figure import CLIPS
from .generate import AMBER, SAGE, SLATE
from .parts import HAIR, HEADS, LEGS, TOPS, Head

VIOLET = {'l': '#a075c4', 'm': '#8a5cb4', 'd': '#4c2c70'}       # parts.ORIGINAL_CHARACTERS 'beanie-hoodie'
TEAL = {'l': '#4fb4a9', 'm': '#2f9e94', 'd': '#1b5f66'}         # 'tousled-hoodie'
BLUE = {'l': '#6488d2', 'm': '#4a72c4', 'd': '#28448c'}         # the blazer's own
RED = {'l': '#e0564f', 'm': '#d43c3c', 'd': '#8c2030'}          # the striped tee's own
GREEN = {'l': '#6cbc50', 'm': '#48a838', 'd': '#2a6630'}        # the hoodie's own
AMBER_TIE = {'T': '#f29f29', 't': '#b0601a'}                    # the house tie, as on the librarian and the writer


def skirt(ramp: dict[str, str]) -> dict[str, str]:
    return {'D': ramp['m'], 'd': ramp['d']}


def cap(family: str) -> dict[str, str]:
    """The cap in a hair family's four tones."""
    tones = HAIR[family]
    return {'k': tones['H'], 'c': tones['h'], 'C': tones['L'], 'V': tones['R']}


def beanie(family: str) -> dict[str, str]:
    """The beanie in a hair family's four tones; its pompom stays white."""
    tones = HAIR[family]
    return {'k': tones['H'], 'K': tones['h'], 'u': tones['L'], 'V': tones['R']}


FIRST: dict[str, dict] = {
    # ---- people of an encyclopedia ----
    'archivist': {
        'head': 'bob-clip', 'body': 'blazer', 'legs': 'skirt-socks', 'facing': 'right',
        'head_colors': HAIR['ink'], 'body_colors': SAGE | AMBER_TIE, 'legs_colors': skirt(SAGE),
    },
    'editor': {
        'head': 'side-part', 'body': 'cardigan', 'legs': 'chinos-sneakers', 'facing': 'left',
        'head_colors': HAIR['navy'], 'body_colors': SLATE,
    },
    'tester': {
        'head': 'cap', 'body': 'hoodie', 'legs': 'shorts-socks', 'facing': 'right',
        'body_colors': TEAL, 'pose': 'wave',
    },
    'cook': {
        'head': 'toque', 'body': 'chef-coat', 'legs': 'check-clogs', 'facing': 'left',
        'head_colors': HAIR['honey'], 'body_colors': AMBER_TIE,
    },
    'courier': {
        'head': 'beanie', 'body': 'striped-tee', 'legs': 'chinos-sneakers', 'facing': 'right',
        'head_colors': HAIR['chestnut'] | beanie('honey'), 'pose': 'stride',
    },
    'striker': {
        'head': 'ponytail', 'body': 'kit', 'legs': 'kit-shorts', 'facing': 'left',
        'head_colors': HAIR['ink'], 'body_colors': TEAL, 'pose': 'cheer',
    },
    'pupil': {
        'head': 'bob-clip', 'body': 'striped-tee', 'legs': 'skirt-socks', 'facing': 'right',
        'head_colors': HAIR['honey'], 'body_colors': BLUE,
    },
    'professor': {
        'head': 'side-part', 'body': 'cardigan', 'legs': 'chinos-sneakers', 'facing': 'left',
        'body_colors': VIOLET,
    },
    # ---- visitors ----
    'surveyor': {
        'head': 'tousled', 'body': 'hoodie', 'legs': 'shorts-socks', 'facing': 'right',
        'head_colors': HAIR['navy'], 'body_colors': SLATE, 'pose': 'wave',
    },
    'gardener': {
        'head': 'ponytail', 'body': 'cardigan', 'legs': 'skirt-socks', 'facing': 'left',
        'body_colors': SAGE, 'legs_colors': skirt(AMBER),
    },
    'scorer': {
        'head': 'cap', 'body': 'striped-tee', 'legs': 'chinos-sneakers', 'facing': 'right',
        'head_colors': HAIR['ink'] | cap('navy'), 'body_colors': TEAL,
    },
    'bookbinder': {
        'head': 'beanie', 'body': 'cardigan', 'legs': 'check-clogs', 'facing': 'left',
        'head_colors': HAIR['honey'],
    },
    'illustrator': {
        'head': 'bob-clip', 'body': 'hoodie', 'legs': 'shorts-socks', 'facing': 'right',
        'head_colors': HAIR['chestnut'] | {'c': TEAL['l']}, 'body_colors': VIOLET,
    },
    'guide': {
        'head': 'side-part', 'body': 'striped-tee', 'legs': 'chinos-sneakers', 'facing': 'left',
        'head_colors': HAIR['honey'], 'body_colors': SAGE, 'pose': 'open',
    },
    'intern': {
        'head': 'tousled', 'body': 'blazer', 'legs': 'chinos-sneakers', 'facing': 'right',
        'head_colors': HAIR['chestnut'],
    },
    'runner': {
        'head': 'ponytail', 'body': 'hoodie', 'legs': 'shorts-socks', 'facing': 'left',
        'head_colors': HAIR['navy'] | {'r': AMBER['m']}, 'body_colors': TEAL, 'pose': 'stride',
    },
    # ---- more of the same heads, other families ----
    'groundskeeper': {
        'head': 'cap', 'body': 'hoodie', 'legs': 'chinos-sneakers', 'facing': 'right',
        'head_colors': HAIR['chestnut'] | cap('honey'),
    },
    'clerk': {
        'head': 'beanie', 'body': 'blazer', 'legs': 'chinos-sneakers', 'facing': 'left',
        'head_colors': HAIR['chestnut'], 'body_colors': SLATE | AMBER_TIE,
    },
    'curator': {
        'head': 'tousled', 'body': 'cardigan', 'legs': 'check-clogs', 'facing': 'right',
        'body_colors': AMBER,
    },
    'registrar': {
        'head': 'ponytail', 'body': 'blazer', 'legs': 'skirt-socks', 'facing': 'left',
        'head_colors': HAIR['ink'] | {'r': VIOLET['l']}, 'body_colors': VIOLET, 'legs_colors': skirt(VIOLET),
    },
    'apprentice': {
        'head': 'bob-clip', 'body': 'hoodie', 'legs': 'skirt-socks', 'facing': 'right',
        'head_colors': HAIR['navy'], 'body_colors': AMBER,
    },
    'baker': {
        'head': 'toque', 'body': 'chef-coat', 'legs': 'check-clogs', 'facing': 'left',
        'head_colors': HAIR['navy'], 'body_colors': {'T': TEAL['m'], 't': TEAL['d']},
    },
    'sprinter': {
        'head': 'tousled', 'body': 'striped-tee', 'legs': 'shorts-socks', 'facing': 'right',
        'head_colors': HAIR['honey'], 'pose': 'leap',
    },
    'usher': {
        'head': 'cap', 'body': 'cardigan', 'legs': 'skirt-socks', 'facing': 'left',
        'head_colors': HAIR['honey'], 'body_colors': SAGE, 'pose': 'wave',
    },
}


def trousers(dark: str, light: str) -> dict[str, str]:
    """The chinos in another cloth."""
    return {'q': dark, 'Q': light}


SECOND: dict[str, dict] = {
    'scholar': {
        'head': 'glasses', 'body': 'sweater', 'legs': 'chinos-sneakers', 'facing': 'right',
    },
    'chemist': {
        'head': 'long-straight', 'body': 'lab-coat', 'legs': 'skirt-tights', 'facing': 'left',
    },
    'coach': {
        'head': 'headband', 'body': 'tracksuit', 'legs': 'chinos-sneakers', 'facing': 'right',
        'head_colors': HAIR['ink'], 'legs_colors': trousers('#003f79', '#0061b8'), 'pose': 'wave',
    },
    'cadet': {
        'head': 'crop', 'body': 'gakuran', 'legs': 'chinos-sneakers', 'facing': 'left',
        'legs_colors': trousers('#3a352c', '#5a5349'),
    },
    'mate': {
        'head': 'twin-tails', 'body': 'sailor', 'legs': 'skirt-socks', 'facing': 'right',
        'legs_colors': {'D': '#485a79', 'd': '#364154'},
    },
    'farmer': {
        'head': 'sun-hat', 'body': 'overalls', 'legs': 'chinos-sneakers', 'facing': 'left',
        'legs_colors': trousers('#0058fc', '#288eff'),
    },
    'keeper': {
        'head': 'beard', 'body': 'cardigan', 'legs': 'chinos-sneakers', 'facing': 'right',
        'head_colors': HAIR['silver'], 'body_colors': SAGE,
    },
    'dancer': {
        'head': 'top-bun', 'body': 'striped-tee', 'legs': 'shorts-bare', 'facing': 'left',
        'head_colors': HAIR['rose'], 'body_colors': TEAL, 'pose': 'cheer',
    },
    'poet': {
        'head': 'braid', 'body': 'sweater', 'legs': 'skirt-tights', 'facing': 'right',
        'body_colors': SAGE | AMBER_TIE,
    },
    'singer': {
        'head': 'curly', 'body': 'hoodie', 'legs': 'shorts-bare', 'facing': 'left',
        'body_colors': VIOLET,
    },
    'tutor': {
        'head': 'glasses', 'body': 'blazer', 'legs': 'chinos-sneakers', 'facing': 'right',
        'head_colors': HAIR['silver'], 'body_colors': SLATE | AMBER_TIE,
    },
    'drummer': {
        'head': 'tousled', 'body': 'kit', 'legs': 'kit-shorts', 'facing': 'left',
        'head_colors': HAIR['crimson'], 'body_colors': TEAL, 'pose': 'cheer',
    },
    'florist': {
        'head': 'long-straight', 'body': 'overalls', 'legs': 'chinos-sneakers', 'facing': 'right',
        'head_colors': HAIR['honey'], 'legs_colors': trousers('#0058fc', '#288eff'),
    },
    'twin': {
        'head': 'twin-tails', 'body': 'hoodie', 'legs': 'shorts-socks', 'facing': 'left',
        'head_colors': HAIR['rose'] | {'r': AMBER['m']}, 'body_colors': TEAL,
    },
    'skipper': {
        'head': 'beard', 'body': 'tracksuit', 'legs': 'chinos-sneakers', 'facing': 'right',
        'head_colors': HAIR['copper'], 'body_colors': RED,
    },
    'prefect': {
        'head': 'top-bun', 'body': 'blazer', 'legs': 'skirt-tights', 'facing': 'left',
        'head_colors': HAIR['chestnut'],
    },
    'picnicker': {
        'head': 'sun-hat', 'body': 'striped-tee', 'legs': 'shorts-bare', 'facing': 'right',
        'head_colors': HAIR['chestnut'], 'body_colors': SAGE,
    },
    'bassist': {
        'head': 'curly', 'body': 'striped-tee', 'legs': 'chinos-sneakers', 'facing': 'left',
        'head_colors': HAIR['crimson'], 'pose': 'open',
    },
    'jogger': {
        'head': 'headband', 'body': 'kit', 'legs': 'kit-shorts', 'facing': 'right',
        'head_colors': HAIR['honey'] | {'r': '#589ed5', 'k': '#1f51a3'}, 'pose': 'stride',
    },
    'weaver': {
        'head': 'braid', 'body': 'cardigan', 'legs': 'skirt-socks', 'facing': 'left',
        'head_colors': HAIR['plum'],
    },
    'analyst': {
        'head': 'crop', 'body': 'lab-coat', 'legs': 'check-clogs', 'facing': 'right',
        'head_colors': HAIR['silver'],
    },
    'class-rep': {
        'head': 'glasses', 'body': 'gakuran', 'legs': 'chinos-sneakers', 'facing': 'left',
        'head_colors': HAIR['ink'], 'legs_colors': trousers('#3a352c', '#5a5349'),
    },
    'surfer': {
        'head': 'curly', 'body': 'hoodie', 'legs': 'shorts-bare', 'facing': 'right',
        'head_colors': HAIR['copper'], 'body_colors': AMBER, 'pose': 'wave',
    },
    'duchess': {
        'head': 'long-straight', 'body': 'sweater', 'legs': 'skirt-tights', 'facing': 'left',
        'head_colors': HAIR['rose'],
    },
}

# ---- Figures by rule ----
# Cloth besides the ramps above: light, mid and dark of the main cloth of one of Pocket Academy 3's outfits
# (named beside each), and the second set of tops' own.
CLOTH: dict[str, dict[str, str]] = {
    'sage': SAGE, 'slate': SLATE, 'amber': AMBER, 'violet': VIOLET, 'teal': TEAL, 'blue': BLUE, 'red': RED,
    'green': GREEN,
    'scarlet': {'l': '#d80044', 'm': '#b80039', 'd': '#790025'},     # body22
    'aqua': {'l': '#4acfb9', 'm': '#3e9e90', 'd': '#31776e'},        # body44
    'pink': {'l': '#fd8aa9', 'm': '#ef6083', 'd': '#c94d6c'},        # body45
    'indigo': {'l': '#835cd1', 'm': '#7550bf', 'd': '#5544ad'},      # body52
    'vermilion': {'l': '#f14832', 'm': '#db1424', 'd': '#8a001f'},   # body53
    'maroon': {'l': '#b24646', 'm': '#a43b3b', 'd': '#6f3030'},      # body06
    'royal': {'l': '#597bd5', 'm': '#415ab1', 'd': '#1f3274'},       # body07
    'gold': {'l': '#f5bb30', 'm': '#eca715', 'd': '#ba7910'},        # body01
    'track': {'l': '#0073d8', 'm': '#0061b8', 'd': '#003f79'},       # body21, the tracksuit's own
    'lilac': {'l': '#d9baf3', 'm': '#c39ce6', 'd': '#a676c7'},       # bodyT04, the sweater's own
    'yolk': {'l': '#ffc108', 'm': '#e29707', 'd': '#8f5504'},        # body51, the overalls' tee
    'olive': {'l': '#736b5d', 'm': '#5a5349', 'd': '#3a352c'},       # body00, the gakuran's own
}
# What a clip, a ribbon or a hair tie is coloured: the parts' own and the house colours.
# Every candidate is of the one build Pocket Academy 3 draws: 13 px across the hands on all 48 of
# its outfits that carry nothing. Slim and broad figures (11 and 15 px) are not in the game.

# The shoes under the chinos go with the top: white trainers with casual tops, grey with knitwear
# and overalls, and the brown leather the legs are drawn in with the rest. Dark to light, then the toe.
SHOES = {
    'white': {'x': '#c4c8d4', 'X': '#f4f4f0', 'u': '#ffffff'},
    'grey': {'x': '#8a8c92', 'X': '#b6b8bc', 'u': '#d6d8da'},
}
SHOD = {'hoodie': 'white', 'striped-tee': 'white', 'tracksuit': 'white', 'sweater': 'grey', 'overalls': 'grey'}


def shod(who: dict) -> dict:
    """`who` in the shoes that go with its top, unless it has shoes of its own."""
    shoes = SHOES.get(SHOD.get(who['body'], ''))
    if who['legs'] != 'chinos-sneakers' or not shoes:
        return who
    return who | {'legs_colors': shoes | who.get('legs_colors', {})}


FIRST = {name: shod(who) for name, who in FIRST.items()}
SECOND = {name: shod(who) for name, who in SECOND.items()}

ACCENTS = ('#f7b23b', '#e8443a', '#15ae67', '#589ed5', VIOLET['l'], '#ee7080', TEAL['l'])
BANDS = (('#ff5937', '#c1272b'), ('#589ed5', '#1f51a3'))    # the headband's two on face_man13
ORIGINAL_HEADS = ('bob-clip', 'side-part', 'tousled', 'ponytail', 'cap', 'beanie', 'toque', 'long-straight',
                  'twin-tails', 'top-bun', 'braid', 'curly', 'crop', 'glasses', 'headband', 'beard', 'sun-hat')
# Pocket Academy 3 draws a two-row hand beside a skirt or shorts and a one-row hand beside trousers, so a
# top goes with the legs its hand is drawn for (parts.Top.hand); the kit goes with its own shorts.
SKIRTED = (('cardigan', 'striped-tee', 'sailor'), ('skirt-socks', 'skirt-tights', 'shorts-socks', 'shorts-bare'))
TROUSERED = (('hoodie', 'blazer', 'sweater', 'lab-coat', 'tracksuit', 'overalls', 'gakuran'), ('chinos-sneakers',))
# Twelve tops go round in twelve turns: seven with trousers, three with a skirt or shorts, the kit; the
# twelfth turn is a trousered one again, since the chef's coat comes only with its toque.
TURNS = ('T', 'S', 'T', 'T', 'S', 'T', 'T', 'S', 'T', 'T', 'K', 'T')
WHITE = ('chef-coat', 'lab-coat', 'sailor')         # tops that stay white: only their details could change
SUITS = ('tracksuit', 'gakuran')                    # tops whose trousers are of the same cloth
# The third, fourth and fifth sets of heads: hair only.
HAIRSTYLES = ('spiky', 'windswept', 'pompadour', 'bowl', 'swept-fringe', 'slick-back', 'curtains', 'low-tails',
              'double-buns', 'flip', 'blunt-bob', 'high-tail', 'wavy', 'afro',
              'bald-crown', 'long-back', 'twin-braids', 'beehive', 'cowlick', 'sprout', 'mullet', 'side-tail',
              'forelock', 'fluffy', 'flat-top', 'bald',
              'side-swept', 'long-part', 'lob', 'pixie', 'low-ponytail', 'half-up', 'low-bun', 'air-bangs', 'side-braid',
              'short-perm')
# Heads with a tie, a band or beads to colour (role 'r').
TIED = ('ponytail', 'top-bun', 'braid', 'twin-tails', 'low-tails', 'double-buns', 'high-tail',
        'twin-braids', 'sprout', 'side-tail', 'low-ponytail', 'half-up', 'low-bun', 'side-braid')
PRIMES = (23, 29, 31, 37, 41, 43, 47, 53, 59, 61)


def pick(options, i: int, salt: int):
    """
    The option for figure `i`: each list is walked in strides of a prime of its own, so every option
    comes up equally often and no two lists keep step. No random numbers: the same figures every run.
    """
    return options[(i * PRIMES[salt] + i // len(options) + salt) % len(options)]


def worn(who: dict) -> str:
    """
    What `who` looks like, whichever way it is written: its parts and build with every colour they
    are drawn in. A cloth that is the top's own colours is the same figure as no cloth at all.
    """
    return json.dumps({
        'head': who['head'], 'body': who['body'], 'legs': who['legs'], 'build': who.get('build', 'regular'),
        'head_colors': HEADS[who['head']].colors | (who.get('head_colors') or {}),
        'body_colors': TOPS[who['body']].colors | (who.get('body_colors') or {}),
        'legs_colors': LEGS[who['legs']].colors | (who.get('legs_colors') or {}),
    }, sort_keys=True)


def mixed(count: int, heads: tuple[str, ...] = ORIGINAL_HEADS, prefix: str = 'mix',
          taken: tuple[dict, ...] = ()) -> dict[str, dict]:
    """
    `count` figures by rule with the heads of `heads`, named <prefix>001 onwards. Each takes the next
    head, hair family, top, legs and cloth in turn (see `pick`), within what goes together:

      - a top with the legs its hand is drawn for (SKIRTED, TROUSERED), the kit with its shorts;
      - the toque with the chef's coat and the checked trousers and clogs, which are kitchen wear and
        go with nothing else;
      - white tops stay white; a tracksuit's and a gakuran's trousers are of their cloth, and the
        overalls' are of the bib's;
      - a cap or a beanie is in its own colours or in a hair family's four tones, turn about.

    A figure that looks like an earlier one, one of FIRST and SECOND or one of `taken` is passed over.
    """
    families = tuple(HAIR)
    cloths = tuple(CLOTH)
    made: dict[str, dict] = {}
    seen = {worn(who) for who in (*(FIRST | SECOND).values(), *taken)}
    i = 0
    while len(made) < count:
        group = TURNS[i % len(TURNS)]
        head = pick(heads, i, 0)
        if head == 'toque':
            body, legs = 'chef-coat', 'check-clogs'
        elif group == 'K':
            body, legs = 'kit', 'kit-shorts'
        else:
            tops, bottoms = SKIRTED if group == 'S' else TROUSERED
            body, legs = pick(tops, i, 1), pick(bottoms, i, 2)
        # A head without hair (bald) has no hair family to take.
        head_colors = dict(HAIR[pick(families, i, 3)]) if 'H' in HEADS[head].colors else {}
        if head == 'bob-clip':
            head_colors['c'] = pick(ACCENTS, i, 4)
        elif head in TIED:
            head_colors['r'] = pick(ACCENTS, i, 4)
        elif head == 'headband':
            head_colors['r'], head_colors['k'] = pick(BANDS, i, 4)
        elif head in ('cap', 'beanie') and i % 2:
            head_colors |= (cap if head == 'cap' else beanie)(pick(families, i, 5))
        who: dict = {'head': head, 'body': body, 'legs': legs, 'facing': 'right' if i % 2 else 'left',
                     'head_colors': head_colors}
        cloth = None if body in WHITE or i % 5 == 0 else CLOTH[pick(cloths, i, 6)]
        if cloth:
            who['body_colors'] = dict(cloth)
        own = cloth or TOPS[body].colors
        other = CLOTH[pick(cloths, i, 7)]
        if legs == 'chinos-sneakers':
            if body in SUITS:
                who['legs_colors'] = trousers(own['d'], own['m'])
            elif body == 'overalls':
                who['legs_colors'] = trousers(TOPS[body].colors['t'], TOPS[body].colors['T'])
            elif i % 2:
                who['legs_colors'] = trousers(other['d'], other['m'])
        elif legs != 'check-clogs' and legs != 'kit-shorts' and i % 3:
            who['legs_colors'] = skirt(other)
        i += 1
        who = shod(who)
        key = worn(who)
        if key in seen:
            continue
        seen.add(key)
        made[f'{prefix}{len(made) + 1:03d}'] = who
    return made


MIXED: dict[str, dict] = mixed(952)     # with FIRST and SECOND, a thousand
STYLED: dict[str, dict] = mixed(4 * len(HAIRSTYLES), HAIRSTYLES, 'cut', tuple(MIXED.values()))
GROUPS = {'first': FIRST, 'second': SECOND, 'mixed': MIXED, 'styled': STYLED}
CANDIDATES: dict[str, dict] = FIRST | SECOND | MIXED | STYLED


def figure_of(name: str) -> PixelCanvas:
    return build_character(**CANDIDATES[name])


def face_of(name: str) -> PixelCanvas:
    """A candidate's head alone, closed under the chin, as generate.build_logo draws the site's mark."""
    who = CANDIDATES[name]
    head = Head(who['head'], who.get('head_colors')).cell('front').pixels
    x0, y0 = min(x for x, _ in head), min(y for _, y in head)
    chin = max(y for _, y in head)
    outline = head[min(x for x, y in head if y == chin), chin]
    c = PixelCanvas(max(x for x, _ in head) - x0 + 1, chin - y0 + 2)
    for (x, y), colour in head.items():
        c.px(x - x0, y - y0, colour)
        if y == chin and colour != outline:
            c.px(x - x0, y - y0 + 1, outline)
    return c


def sheet(names: list[str], columns: int = 8, scale: int = 4, face_scale: int = 4):
    """The named candidates, numbered, on the site's page colour; under each row of figures, their heads alone."""
    from PIL import Image, ImageDraw
    paper = (0xFA, 0xF8, 0xF3, 255)
    figures = [figure_of(n).to_image(scale=scale) for n in names]
    faces = [face_of(n).to_image(scale=face_scale) for n in names]
    cw = max(max(i.width for i in figures), max(i.width for i in faces)) + 16
    fh, hh = max(i.height for i in figures), max(i.height for i in faces)
    rh = 16 + fh + 8 + hh + 20
    rows = (len(names) + columns - 1) // columns
    out = Image.new('RGBA', (columns * cw, rows * rh), paper)
    pen = ImageDraw.Draw(out)
    for n, (name, figure, face) in enumerate(zip(names, figures, faces)):
        x, y = (n % columns) * cw, (n // columns) * rh
        pen.text((x + 6, y + 2), name if name[:3] in ('mix', 'cut') else f'{n + 1} {name}', fill=(60, 45, 35, 255))
        out.alpha_composite(figure, (x + (cw - figure.width) // 2, y + 16 + fh - figure.height))
        out.alpha_composite(face, (x + (cw - face.width) // 2, y + 16 + fh + 8 + hh - face.height))
    return out.convert('RGB')


DIRECTIONS = {'down-left': ('front', 'left'), 'down-right': ('front', 'right'),
              'up-left': ('back', 'left'), 'up-right': ('back', 'right')}
# The words study/dataset.py captions the game's figures with, and more of the same kind for the other clips.
CAPTION = {'stand': 'standing', 'walk': 'walking', 'run': 'running', 'sit': 'sitting', 'wave': 'waving',
           'cheer': 'cheering', 'look': 'looking back', 'type': 'typing', 'sit-look': 'sitting, looking back'}
FRONT_ONLY = ('run',)                       # the airborne cells are drawn from the front only
BACK_ONLY = ('sit', 'type', 'sit-look')     # from the front a seated figure is only what shows above a desk


def export(out: Path, names: list[str], actions: list[str], directions: list[str]) -> dict:
    """Write every named candidate in every action and direction to `out`, which must not exist yet."""
    from PIL import Image, ImageDraw
    out.mkdir(parents=True, exist_ok=False)
    (out / 'native').mkdir()
    selected, counts, previews = [], Counter(), []
    with (out / 'inventory.jsonl').open('w') as inventory:
        for name in names:
            who = CANDIDATES[name]
            parts_of = {k: who[k] for k in ('head', 'body', 'legs')}
            wear = {k: v for k, v in who.items() if k not in ('head', 'body', 'legs', 'facing', 'pose')}
            person = figure(**parts_of, **wear)
            for action in actions:
                for direction in directions:
                    view, facing = DIRECTIONS[direction]
                    if (action in FRONT_ONLY and view == 'back') or (action in BACK_ONLY and view == 'front'):
                        continue
                    seen: dict[str, str] = {}
                    for beat, (canvas, origin) in enumerate(person.frames(action, view, facing)):
                        identity = f'{name}-{action}-{beat}-{direction}'
                        image = canvas.to_image(scale=1)
                        box = image.getchannel('A').getbbox()
                        image = image.crop(box)
                        digest = hashlib.sha256(f'{image.size}:'.encode() + image.tobytes()).hexdigest()
                        record = dict(id=identity, candidate=name, **parts_of, **wear, action=action, direction=direction,
                                      beat=beat, size=list(image.size), sha256=digest,
                                      origin=[origin[0] - box[0], origin[1] - box[1]])
                        if digest in seen:
                            record.update(selection='duplicate', duplicate_of=seen[digest])
                        else:
                            seen[digest] = identity
                            record['file_name'] = f'native/{identity}.png'
                            record['text'] = (f'pixel art, full body character, {CAPTION[action]}, facing {direction}, '
                                              'isolated on transparent background')
                            image.save(out / record['file_name'])
                            (out / 'native' / f'{identity}.txt').write_text(record['text'] + '\n')
                            selected.append(record)
                            record['selection'] = 'selected'
                            if name == names[0] or (action == 'stand' and beat == 0 and direction == 'down-left'):
                                previews.append((identity, image))
                        counts[record['selection']] += 1
                        inventory.write(json.dumps(record) + '\n')
    (out / 'selection.jsonl').write_text(''.join(json.dumps(r) + '\n' for r in selected))
    (out / 'metadata.jsonl').write_text(''.join(json.dumps(dict(file_name=r['file_name'], text=r['text'])) + '\n' for r in selected))
    report = dict(candidates=names, actions=actions, directions=directions, selection=dict(counts),
                  selected_by_action=dict(Counter(r['action'] for r in selected)),
                  selected_by_direction=dict(Counter(r['direction'] for r in selected)),
                  deduplication='Exact RGBA crop within each candidate, action and direction',
                  origin='The pixel of the figure\'s origin (the middle of the floor under it) in the crop',
                  source='kairopixel original parts; no cell of a game sprite')
    (out / 'report.json').write_text(json.dumps(report, indent=2) + '\n')
    # The first candidate in everything, then every candidate standing: enough to see what the folder holds.
    scale, cw, ch, columns = 3, 26, 36, 16
    sheet_ = Image.new('RGBA', (columns * cw * scale, ((len(previews) + columns - 1) // columns) * ch * scale), (250, 248, 243, 255))
    for n, (_, image) in enumerate(previews):
        big = image.resize((image.width * scale, image.height * scale), Image.NEAREST)
        x, y = (n % columns) * cw * scale, (n // columns) * ch * scale
        sheet_.alpha_composite(big, (x + (cw * scale - big.width) // 2, y + ch * scale - big.height - 3))
    sheet_.convert('RGB').save(out / 'preview.png')
    return report


def main() -> None:
    from .study.native_grid import CACHE
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('command', nargs='?', choices=('sheets', 'export'), default='sheets')
    parser.add_argument('--out', type=Path, default=CACHE / 'cast-export')
    parser.add_argument('--group', action='append', choices=sorted(GROUPS), help='repeatable; default all')
    parser.add_argument('--candidate', action='append', choices=sorted(CANDIDATES), help='repeatable; default all')
    parser.add_argument('--action', action='append', choices=sorted(CLIPS), help='repeatable; default all')
    parser.add_argument('--direction', action='append', choices=sorted(DIRECTIONS), help='repeatable; default all')
    args = parser.parse_args()
    if args.command == 'export':
        if args.out.exists():
            raise SystemExit(f'{args.out} exists already; move it away or name another folder with --out')
        names = [name for group in args.group or list(GROUPS) for name in GROUPS[group]
                 if not args.candidate or name in args.candidate]
        report = export(args.out.expanduser().resolve(), names,
                        args.action or list(CLIPS), args.direction or list(DIRECTIONS))
        print(f'{report["selection"]} in {args.out}')
        print('by action:', report['selected_by_action'])
        print('by direction:', report['selected_by_direction'])
        return
    CACHE.mkdir(parents=True, exist_ok=True)
    for tag, group in GROUPS.items():
        names = list(group)
        pages = [names[n:n + 80] for n in range(0, len(names), 80)]
        for n, page in enumerate(pages):
            path = CACHE / (f'cast-{tag}.png' if len(pages) == 1 else f'cast-{tag}-{n + 1}.png')
            sheet(page, columns=8 if len(pages) == 1 else 16, scale=4 if len(pages) == 1 else 3).save(path)
            print(f'{len(page)} candidates: {path}')


if __name__ == '__main__':
    main()
