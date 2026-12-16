"""
Heads and outfits: the sheets a Figure (figure.py) is put together from.

A Head gives a front cell and, derived from it, a back cell. An Outfit is a top and legs in a
build; it gives one body cell per pose and view, with torso, arms, legs, shoes and the band
on the floor in it, as a body sheet of the originals does.

The original parts are drawn from rules surveyed on the originals, not transcribed:
  - Hair tones alternate in strands 1 to 2 px wide that follow the hair's flow. On dark and
    brown hair the darkest tone is the base and the highlight is a broken band one or two
    rows below the crown. Blond hair is the reverse: a mid-tone base with darker strand tips.
  - The fringe ends in separate strands over the forehead, with skin showing between them.
  - In the 3/4 view the face sits towards the facing side: thick hair behind, one lock or
    none in front. The far hand is 1 px wide, the near one 2.
  - Hats cover the top five or six rows, keep their own highlight, and show hair below them.
  - Clothes carry their details on the centreline (a shirt and a tie, a bow, buttons), each
    a material with tones of its own, lit shoulder pixels and a darker hem row.
The transcribed parts of reference.py can be worn too where the game art is mounted, as they
were measured: standing, seen from the front, in the regular build.
"""

from __future__ import annotations
from dataclasses import dataclass, replace

from . import reference
from .engine import parse_color
from .figure import Cell, Part
from .shading import _mix, rim_lines, shade

# Shared skin and face roles. Parts add their own roles (hair, eyes, clothes) on top.
SKIN: dict[str, str] = {
    'S': '#fdd89c',  # base skin
    's': '#d98348',  # jaw and neck shade
    'B': '#f5a082',  # cheek blush
    'W': '#fbf5d6',  # highlight between the eyes
    'M': '#f74048',  # mouth
    'I': '#775236',  # skin in the shadow of cloth: under a short sleeve, under shorts
}

# ---- Original parts ----
# Drawn from the rules in the module docstring, not transcribed from any sprite, so nothing
# here is scored by benchmark.py. Their proportions follow survey.py, which measured 161
# heads and 78 whole figures across 35 games: 25 to 27 px tall with about 10 rows above the
# mouth and 14 below, a one-row neck narrower than the shoulders, cheeks that reach further
# back on the two rows above the mouth than on the eye rows, and hair lit in patches two or
# three rows below the crown. Colours follow the same survey: hair is a dark base (about 36%
# of its pixels) with mid strands (37%) and highlights (24%), and clothes are saturated
# mid-dark colours (median brightness about 106 of 255) with a shade tone over about half of
# the top. The face, neck and arms follow the survey's cell-by-cell model: a one-pixel ear on
# the row below the pupils, blush in a band from behind the eye down to the chin and beside
# the mouth on the front, a red-brown line instead of the outline under the back of the jaw,
# a neck row in that red-brown between the shoulder outline, and one-pixel arms. Hair
# highlights are about six patches of one or two pixels on the second and third rows below
# the crown, whose first row is dark. Tops have three tones, about a quarter light (shoulders,
# upper arms and one detail), with the shade at about 0.4 of the light tone's brightness and
# on the hem; a warm light tone must stay outside the skin colours (blue below 80 or green
# below 130) or the shoulder reads as bare skin. Bodies are 8 rows. Hats are smoother than
# hair: one larger lit area on the top front, dark at the back. Legs are two rows and shoes
# two, the lower one a pixel longer at the toe, in one mid-bright colour with a darker heel;
# under them lies the band (see BAND and SHADOWS), whose first row is the last row of the legs part.
# The original tops are not fixed templates: TOPS holds the torso of each and _assemble_top
# adds neck, arms and outline for a build and a pose (see BUILDS and POSES).
# survey.py prints where ORIGINAL_CHARACTERS fall among the surveyed figures.

OUTLINE = '#26120c'
# A cloth's line tone as a share of its dark tone, per channel. Where Pocket Academy 3's 18
# standing outfits draw the seam between a hanging arm and the torso in cloth (64 cells), its
# brightness is a median 0.57 of the darkest cloth beside it (quartiles 0.45 to 0.89), which is
# a half shade, not the dark tone: the line is a median 0.45 of the main cloth's median
# brightness, the dark tone 0.58 (study/paint.py, `shades`). A top's dark tone is about 0.6 of
# its mid tone, so the line is 0.75 of it.
LINE = 0.75
# The dark band under a standing figure's feet: a nearly black row and a dark grey row
# (survey.py: 37 of 43 standing figures have both; these are the median colours). The games
# draw it two ways (docs/pixel-art-study.md, 2.6): about half close the shoes with a row of
# outline, a pixel of grey at each end, over a row of grey (the measured legs, and the sole
# row of ours); the rest, Pocket Academy 3 among them, set the shoes on two rows of grey
# (SHADOWS), which the legs drawn after it use.
BAND = ((42, 28, 38), (63, 52, 53))
BAND_GREY = '#%02x%02x%02x' % BAND[1]  # the band's corner pixels in the original legs
# Pocket Academy 3's shadow, read on all 52 outfits' cells (study/replica.py): two rows of one
# opaque grey, 13 and 11 px, under shoes with no sole line. It does not follow the feet: it is
# the standing one in every beat but a stride or two, and a figure off the floor leaves it
# there. The outfits draw it in two styles, by kind: (grey standing, grey off the floor, and
# how far each row's ends move from the standing shadow's in a beat, (first row, second row),
# each as (end away from the face, end towards it) in a cell that faces right).
SHADOWS: dict[str, tuple[tuple[int, int, int], tuple[int, int, int], dict]] = {
    # 30 outfits: the school wear, coats, swimwear. Lighter off the floor; wider away from the
    # face under the stride, a pixel narrower on the side the figure faces under the stride
    # seen from behind.
    'school': ((64, 63, 63), (85, 78, 78), {'stride': ((-2, 0), (-2, 1)), 'stride back': ((0, -1), (0, -1))}),
    # 14 outfits: tracksuits, the football kits, club and band uniforms, overalls. One grey;
    # wider at both ends under the stride and under the step seen from behind.
    'sport': ((79, 79, 79), (79, 79, 79), {'stride': ((-2, 1), (-2, 1)), 'step back': ((-2, 1), (-2, 1))}),
}
# Face roles of the original parts, the median colours of those cells in survey.py:
# p pale blush (behind the eye, beside the mouth), b deep blush (lower cheek, front jaw),
# n the red-brown that replaces the outline under the jaw and fills the neck, e/E the eyes.
# A part's own colours win over these, so a head must not reuse p, b, n, e or E (nor the SKIN
# roles S, B, W, M) for hair or a hat.
FACE = {'p': '#f7b281', 'b': '#ee9468', 'n': '#944031', 'e': '#6d423b', 'E': '#240f09'}
# Hair ramps, dark to light: H base shadow, h strand, L highlight, R brightest highlight pixel.
# honey and navy start from the median tones of those hair families in survey.py, their mid
# tones adjusted slightly.
HAIR: dict[str, dict[str, str]] = {
    # chestnut and ink keep the dark and the strand tone close together (a brightness of about 35
    # and 50 of 255), as Pocket Academy 3's dark hair does, so the two read as one mass and only
    # the lit cells stand out. As medians of the surveyed games' hair the strand tone was at 82,
    # and every dark cell beside a strand read as a speckle. The colours themselves are ours.
    'chestnut': {'H': '#34201a', 'h': '#4d2f24', 'L': '#8c6654', 'R': '#c7a48f'},
    'ink': {'H': '#2b2622', 'h': '#3b352f', 'L': '#57504a', 'R': '#6f6860'},
    'honey': {'H': '#6b3f1c', 'h': '#b08a1e', 'L': '#e5c237', 'R': '#f4dc50'},
    'navy': {'H': '#302755', 'h': '#4e5c9e', 'L': '#72a3be', 'R': '#a4cfe0'},
    # Five more, each the four commonest hair tones of one of Pocket Academy 3's heads, dark to light:
    # face_man20, face_man19, face_man26, face_woman02, face_woman04.
    'silver': {'H': '#5c5855', 'h': '#76716c', 'L': '#928c85', 'R': '#aea69e'},
    'crimson': {'H': '#6b1832', 'h': '#a21c2c', 'L': '#c33e4e', 'R': '#f37076'},
    'copper': {'H': '#8a360d', 'h': '#a94610', 'L': '#d06514', 'R': '#ed9c4b'},
    'rose': {'H': '#9e2f50', 'h': '#c8436b', 'L': '#e65e81', 'R': '#f999a6'},
    'plum': {'H': '#643f87', 'h': '#8b58b0', 'L': '#c07fdf', 'R': '#e098e7'},
}

HAIR_RAMP = ('HhLR',)
# Bare scalp (Part.scalp): the skin's colour, its shade towards the back of the head and a patch of light.
SCALP = {'K': SKIN['S'], 'k': FACE['p'], 'w': SKIN['W']}

HEADS: dict[str, Part] = reference.HEADS | {
    'bob-clip': Part(
        rows=(
            '.....oooooo....',
            '...ooHhhhhhoo..',
            '..oHhhLLhhhhho.',
            '.oHhLRhhhHccHo.',
            '.oHhhhHhSSShHo.',
            '.oHHhHSSSSSSho.',
            '.oHhHHSeSSeSo..',
            '.oHHHpSESSESo..',
            '.oHhHpSeWWeSo..',
            '.oHHhbSSWWSSo..',
            '.oHhHnpSMMSbo..',
            '..oHoonpSSbo...',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['ink'], 'c': '#f7b23b', **FACE},
        ramps=HAIR_RAMP,
    ),
    'side-part': Part(
        rows=(
            '.....oooooo....',
            '...ooHhhhhhoo..',
            '..oHhLLhhhHhho.',
            '.ooHLRhhHhShHho',
            '.oHhhhHhSSSShHo',
            '.oHHhHSSSSSSho.',
            '.oHhHHSeSSeSo..',
            '.oHHhpSESSESo..',
            '..oSHpSeWWeSo..',
            '..opbbSSWWSSo..',
            '...oonpSMMSbo..',
            '....oonpSSbo...',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['chestnut'], **FACE},
        ramps=HAIR_RAMP,
    ),
    # Two tufts on top, parted by an outline notch that runs on into the hair as a strand line,
    # and two tips that stand one pixel out at the back (crown and nape).
    'tousled': Part(
        rows=(
            '....o..oo.o....',
            '...oHooHhoHoo..',
            '..oHhHHhLhHhHo.',
            '.oHhLRhhHhShhHo',
            '..oHhhHhSSShHo.',
            '.oHHhHSSSSSSho.',
            '..oHHHSeSSeSo..',
            '.oHHhpSESSESo..',
            '..oSHpSeWWeSo..',
            '..opbbSSWWSSo..',
            '...oonpSMMSbo..',
            '....oonpSSbo...',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['ink'], **FACE},
        ramps=HAIR_RAMP,
    ),
    'ponytail': Part(
        rows=(
            '.......oooooo....',
            '.....ooHhLhhHo...',
            '....oHLLhLRhLho..',
            '.ooorhLhLhhoLhHo.',
            'oHLhrHhhHhohHoho.',
            'ohLLoHhHoSSSSSho.',
            'oHhHoHHoSeSSeSo..',
            '.oHHoHhpSESSESo..',
            '..oooSHpSeWWeSo..',
            '....opbbSSWWSSo..',
            '.....oonpSMMSbo..',
            '......oonpSSbo...',
        ),
        axis=10,
        colors={'o': OUTLINE, **HAIR['honey'], 'r': '#e8443a', **FACE},
        ramps=HAIR_RAMP,
    ),
    'cap': Part(
        rows=(
            '.....oooooo....',
            '...oocCVVVCoo..',
            '..occCCVVVVCCo.',
            '..occVCCVVCCCo.',
            '..ockkkkkkkCVVo',
            '.oHhHhSSSSSSooo',
            '.oHHhhSeSSeSo..',
            '.oHhHpSESSESo..',
            '..oSHpSeWWeSo..',
            '..opbbSSWWSSo..',
            '...oonpSMMSbo..',
            '....oonpSSbo...',
        ),
        axis=8,
        hat=True,
        colors={
            'o': OUTLINE, 'C': '#d63c32', 'c': '#8a2220', 'k': '#4a1210',
            'V': '#f47a66', **HAIR['chestnut'], **FACE,
        },
        ramps=HAIR_RAMP + ('cCV',),
    ),
    'beanie': Part(
        rows=(
            '......oooo.....',
            '....ooZZzzoo...',
            '..ookKKVVVVKoo.',
            '.okkKKKVVVVKKKo',
            '.okkVKKKVVKKKko',
            '.okuukuukuukuko',
            '.oHHhSSSoSSSHo.',
            '.oHhHoSeSSeSo..',
            '.oHHhpSESSESo..',
            '..oSHpSeWWeSo..',
            '..opbbSSWWSSo..',
            '...oonpSMMSbo..',
            '....oonpSSbo...',
        ),
        axis=8,
        hat=True,
        colors={
            'o': OUTLINE, 'K': '#2f78b8', 'k': '#1e4c80', 'u': '#4a94d4', 'V': '#7cbcea',
            'Z': '#ffffff', 'z': '#c9d0dc', **HAIR['ink'], **FACE,
        },
        ramps=HAIR_RAMP + ('kKV', 'zZ'),
    ),
    'toque': Part(
        rows=(
            '.....ooooooo...',
            '...ooTTTTTttoo.',
            '..otTTtTTTtTtgo',
            '..otTTtTTTtTtgo',
            '...otTTtTTtTgo.',
            '...ogttttttgo..',
            '..oHgtTTTTTto..',
            '.oHhHHSSSSSSo..',
            '.oHHhHSeSSeSo..',
            '.oHhHpSESSESo..',
            '..oSHpSeWWeSo..',
            '..opbbSSWWSSo..',
            '...oonpSMMSbo..',
            '....oonpSSbo...',
        ),
        axis=8,
        hat=True,
        colors={'o': OUTLINE, 'T': '#fbfbf5', 't': '#cfd3dc', 'g': '#aeb4c2', **HAIR['chestnut'], **FACE},
        ramps=HAIR_RAMP + ('gtT',),
    ),
    # ---- A second set (docs/pixel-art-study.md 2.28). The face is the one above, cell for cell; what is
    # new is the hair or the hat, and each feature is drawn the way Pocket Academy 3 draws it on a head
    # of its own (named beside each), not copied from it. Rows under the chin row are hair that hangs
    # over the shoulders: the head is placed by its mouth row, so they lie over the body.
    # Long straight hair with a blunt fringe (face_woman04): the fringe takes the forehead's row and
    # meets the skin with no line; a lock a pixel wide runs down in front of the cheek to the chin; the
    # hair behind ends two rows under the chin.
    'long-straight': Part(
        rows=(
            '.....oooooo....',
            '...ooHhLLhhoo..',
            '..oHhLLhLRhLho.',
            '..oHLhhLhhLhHo.',
            '.oHHhhLhhLhhHo.',
            '.oHhHhHhhHhhho.',
            '.oHHhoSeSSeSho.',
            '.oHhHpSESSESHo.',
            '.oHHhpSeWWeSho.',
            '.oHhHbSSWWSSHo.',
            '.oHHhnpSMMSbho.',
            '.oHhHonpSSboho.',
            '.oHHhHo.....o..',
            '.oHhHho........',
            '..ooooo........',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['plum'], **FACE},
        ramps=HAIR_RAMP,
    ),
    # Two tails tied high (face_woman21): the near one is the ponytail's, hanging to a row under the
    # chin; the far one shows past the face, two pixels wide, and ends at the cheek.
    'twin-tails': Part(
        rows=(
            '.......oooooo......',
            '.....ooHhLhhHo.....',
            '....oHLLhLRhLho....',
            '.ooorhLhLhhoLhHoroo',
            'oHLhrHhhHhohHohorLo',
            'ohLLoHhHoSSSSShoHho',
            'oHhHoHHoSeSSeSoHLo.',
            'ohLHoHhpSESSESoLho.',
            'oHhHoSHpSeWWeSoHho.',
            'ohLHopbbSSWWSSooo..',
            'oHhHooonpSMMSbo....',
            '.oHho.oonpSSbo.....',
            '..oo...............',
        ),
        axis=10,
        past_face=True,
        colors={'o': OUTLINE, **HAIR['chestnut'], 'r': '#15ae67', **FACE},
        ramps=HAIR_RAMP,
    ),
    # Hair drawn back into a knot on the crown, tied at its foot (the knot of face_woman29).
    'top-bun': Part(
        rows=(
            '...oooo........',
            '..oHhLho.......',
            '..oHHhhoooo....',
            '...orrhLhhHo...',
            '..oHLLhLRhLho..',
            '..ohLhLhhoLhHo.',
            '..oHhhHhohHoho.',
            '..oHhHoSSSSSho.',
            '..oHHoSeSSeSo..',
            '..oHhpSESSESo..',
            '..oSHpSeWWeSo..',
            '..opbbSSWWSSo..',
            '...oonpSMMSbo..',
            '....oonpSSbo...',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['ink'], 'r': '#e8443a', **FACE},
        ramps=HAIR_RAMP,
    ),
    # A bob with a plait down the back, tied at its end (face_woman24 wears a short one): the plait is
    # two pixels wide and steps a pixel out and back row by row, its light cell changing sides with it.
    'braid': Part(
        rows=(
            '.....oooooo....',
            '...ooHhLLhho...',
            '..oHhLLhhLRho..',
            '..oHLhHhLhhLho.',
            '..oHHhHoHhohHo.',
            '.oHHhoSSoSSSho.',
            '.oHhHoSeSSeSo..',
            '.oHHopSESSESo..',
            '.oHhHpSeWWeSo..',
            '.oHHhbSSWWSSo..',
            '.oHhHnpSMMSbo..',
            '.oHLoonpSSbo...',
            'oLHo...........',
            '.oHLo..........',
            'oLHo...........',
            '.orro..........',
            '..oo...........',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['copper'], 'r': '#f7b23b', **FACE},
        ramps=HAIR_RAMP,
    ),
    # Curls (face_woman31, face_man25): the outline goes in and out by a pixel all the way round and
    # the three tones change cell by cell, with no patch of light more than two cells long.
    'curly': Part(
        rows=(
            '......oo.oo.....',
            '....ooLhoLhoo...',
            '...oLhHLLhHLho..',
            '..ohLRhHhLLhhLo.',
            '.oLhHhLhHhLhHho.',
            '.oHLhHhLhHhLhHo.',
            'oLhHhLoSSoSSSho.',
            'ohHLhHoSeSSeSLo.',
            'oLhHLhpSESSESo..',
            '.oHhLHpSeWWeSo..',
            '.oLHobbSSWWSSo..',
            '..oooonpSMMSbo..',
            '.....oonpSSbo...',
        ),
        axis=9,
        colors={'o': OUTLINE, **HAIR['honey'], **FACE},
        ramps=HAIR_RAMP,
    ),
    # Cropped close (face_man10): three rows of hair over the forehead, the hairline dipping to a point
    # over the nose, a short sideburn; the head is a row lower than the others.
    'crop': Part(
        rows=(
            '.....oooooo....',
            '...ooHHhhhHoo..',
            '..oHhhLLhhhhHo.',
            '..oHhLhhhHShho.',
            '..oHhhHhSSSSo..',
            '..oHHHSSSSSSo..',
            '..oHhHSeSSeSo..',
            '..oHhpSESSESo..',
            '..oSHpSeWWeSo..',
            '..opbbSSWWSSo..',
            '...oonpSMMSbo..',
            '....oonpSSbo...',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['ink'], **FACE},
        ramps=HAIR_RAMP,
    ),
    # Glasses as face_man06 wears them: three rows over the eyes, which they hide. A row of frame
    # over each lens with the skin between, a row of lens (grey, a lighter cell, a blue one) with the
    # bridge between and the arm running back to the ear, a row of frame under each with the nose's
    # light between. Each lens is three wide; the far one covers the face's edge and its frame ends in
    # a dark cell a pixel beyond it.
    'glasses': Part(
        rows=(
            '.....oooooo....',
            '...ooHhLLhhoo..',
            '..oHhLLhhLRhho.',
            '..oHLhhHhLhhHo.',
            '.oHHhhHhohHhho.',
            '..oHHoSSoSSSho.',
            '.oHhHojjjSjjjJ.',
            '.oHHjjgGqjgGqJ.',
            '..oSHpjjjWjjj..',
            '..opbbSSWWSSo..',
            '...oonpSMMSbo..',
            '....oonpSSbo...',
        ),
        axis=8,
        face_only='jJgGq',
        colors={
            'o': OUTLINE, **HAIR['chestnut'], 'j': '#7e8ea3', 'J': '#161c23', 'g': '#c7c7c7', 'G': '#e0e0e0',
            'q': '#97abc0', **FACE,
        },
        ramps=HAIR_RAMP,
    ),
    # A sports headband (face_man13): one row of cloth where the hair meets the forehead, darker at
    # its two ends, knotted at the back with an end hanging; three tufts stand over it.
    'headband': Part(
        rows=(
            '....o...o......',
            '...oLo.oLoo....',
            '...oHhooLRhoo..',
            '..oHhLhhLhLhho.',
            '..oHLhhLhhLhHo.',
            'orkrrrrrrrrrko.',
            'oroHHoSSoSSSho.',
            'ooHhHoSeSSeSo..',
            '.oHHhpSESSESo..',
            '..oSHpSeWWeSo..',
            '..opbbSSWWSSo..',
            '...oonpSMMSbo..',
            '....oonpSSbo...',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['chestnut'], 'r': '#ff5937', 'k': '#c1272b', **FACE},
        ramps=HAIR_RAMP + ('kr',),
    ),
    # A beard (face_man25): the hair's dark tones from the sideburn down the jaw and across the chin,
    # round the mouth on both sides; no blush under it.
    'beard': Part(
        rows=(
            '.....oooooo....',
            '...ooHhLLhhoo..',
            '..oHhLhLRhLhho.',
            '..oHLhHhLhhLHo.',
            '.oHHhHhhHhhHho.',
            '..oHHoSSoSSSho.',
            '.oHhHoSeSSeSo..',
            '.oHHhpSESSESo..',
            '..oSHhSeWWeSo..',
            '..oHhHSSWWSSo..',
            '...oHhHhMMhho..',
            '....ooHhhhHo...',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['chestnut'], **FACE},
        ramps=HAIR_RAMP,
    ),
    # A straw hat (face_woman22): a low dome with a ribbon, and a brim that stands out two pixels on
    # each side at the forehead's row and closes a row lower, beside the eyes.
    'sun-hat': Part(
        rows=(
            '......oooooo.....',
            '....ooTTTTTtoo...',
            '...otTTTTTTttgo..',
            '...otTTTTTTttgo..',
            '...okrrrrrrrrko..',
            '.ootTTTTTTTTttgoo',
            'ogtoHHoSSSSSSotgo',
            '.ooHhHoSeSSeSooo.',
            '..oHHhpSESSESo...',
            '...oSHpSeWWeSo...',
            '...opbbSSWWSSo...',
            '....oonpSMMSbo...',
            '.....oonpSSbo....',
        ),
        axis=9,
        hat=True,
        colors={
            'o': OUTLINE, 'T': '#daa140', 't': '#ab732d', 'g': '#8e460d', 'r': '#d23a30', 'k': '#8a1e24',
            **HAIR['honey'], **FACE,
        },
        ramps=HAIR_RAMP + ('gtT', 'kr'),
    ),
    # A third set, hair only (docs/pixel-art-study.md, 2.29). Each is drawn the way one head of Pocket Academy 3
    # draws that kind of hair; no cell is that head's.
    # Hair standing up (face_man05): the tips are single cells in the outline's colour, of unequal height, each
    # widening to three cells a row lower, with a notch of outline between two; the forehead shows two rows.
    'spiky': Part(
        rows=(
            '......o...o....',
            '...o.oLo.oLo...',
            '..ohohLhohRho..',
            '..oHhhLhhLLho..',
            '..oHhLhLhLhhho.',
            '.oHhHhHhhHhHho.',
            '..oHHhoSSoSSho.',
            '..oHHoSSSSSSo..',
            '.oHhHoSeSSeSo..',
            '.oHHhpSESSESo..',
            '..oSHpSeWWeSo..',
            '..opbbSSWWSSo..',
            '...oonpSMMSbo..',
            '....oonpSSbo...',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['chestnut'], **FACE},
        ramps=HAIR_RAMP,
    ),
    # Blown forward (face_man15): wedges a row thick that reach past the face, the upper one three cells, the
    # lower two, each closed above and below by the outline; a lock in front of the far cheek and a hooked tip
    # at the crown.
    'windswept': Part(
        rows=(
            '...oo............',
            '...oLoooooo......',
            '..oHhLhLLhhoooo..',
            '..oHLhhLRLhhLLho.',
            '.oHhHhLhhLhHhooo.',
            '..oHHhHhHhLhLho..',
            '..oHHoSSoSSShoo..',
            '.oHhHoSeSSeSho...',
            '.oHHhpSESSESo....',
            '..oSHpSeWWeSo....',
            '..opbbSSWWSSo....',
            '...oonpSMMSbo....',
            '....oonpSSbo.....',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['ink'], **FACE},
        ramps=HAIR_RAMP,
    ),
    # A pompadour (face_man26): a roll that stands a row above the crown and reaches three cells past the
    # face, lit along its top and darkest on its underside, which lies on the forehead and is closed over the
    # far eye by the outline; behind it the hair is drawn back and the temple shows.
    'pompadour': Part(
        rows=(
            '........ooooo....',
            '.....oooLLRLLoo..',
            '...oohhhLhLLRLho.',
            '..ohhLhhhhLhLLho.',
            '..oHhLhhHHhhhLho.',
            '..oHhhSSHHHHHho..',
            '..oHHoSSSSoooo...',
            '.oHhHoSeSSeSo....',
            '.oHHhpSESSESo....',
            '..oSHpSeWWeSo....',
            '..opbbSSWWSSo....',
            '...oonpSMMSbo....',
            '....oonpSSbo.....',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['copper'], **FACE},
        ramps=HAIR_RAMP,
    ),
    # A bowl cut (face_man28): a cap a cell wider than the head on each side, its fringe ending in teeth: a cell
    # of skin over each eye and hair between; no line where the hair meets the cheek.
    'bowl': Part(
        rows=(
            '....ooooooo....',
            '...ohLLLLhho...',
            '..ohLLRLhLLho..',
            '.ohLRLhLLRLLho.',
            '.oHLhLLhLhLhLo.',
            '.oHhLhHShHShho.',
            '.oHhhHSeSSeSo..',
            '.oHhhpSESSESo..',
            '..oHhpSeWWeSo..',
            '..oobbSSWWSSo..',
            '...oonpSMMSbo..',
            '....oonpSSbo...',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['honey'], **FACE},
        ramps=HAIR_RAMP,
    ),
    # A fringe swept across the face (face_man09): it hangs two cells past the face and hides the eye on the
    # side the figure faces but for its last row; its edge is a line running down from the parting.
    'swept-fringe': Part(
        rows=(
            '.....oooooo....',
            '...ooHhLLhhoo..',
            '..oHhLLhLRhLho.',
            '..oHLhhLhhLLhho',
            '.oHHhhHHhLhLhho',
            '..oHHoSSohLhhho',
            '.oHhHoSeSohLhho',
            '.oHHhpSESSohhHo',
            '..oSHpSeWWeoHo.',
            '..opbbSSWWSSo..',
            '...oonpSMMSbo..',
            '....oonpSSbo...',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['navy'], **FACE},
        ramps=HAIR_RAMP,
    ),
    # Combed back from a high forehead (face_man20): three rows of hair on a narrower crown, light and mid
    # tone alternating column by column as strands, and two whole rows of forehead under it.
    'slick-back': Part(
        rows=(
            '.....ooooo.....',
            '....ohLhLho....',
            '...ohLhLhRhoo..',
            '..oHhLhLhLhLho.',
            '..oHhLpSSSSpo..',
            '..oHhhSSSSSSo..',
            '..oHHhSeSSeSo..',
            '..oHhpSESSESo..',
            '..oSHpSeWWeSo..',
            '..opbbSSWWSSo..',
            '...oonpSMMSbo..',
            '....oonpSSbo...',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['silver'], **FACE},
        ramps=HAIR_RAMP,
    ),
    # Parted in the middle (face_woman16's parting): a line of the hair's dark tone from the crown, the forehead
    # showing a cell wide between the two sides, which hang to the cheek on both sides of the face.
    'curtains': Part(
        rows=(
            '.....oooooo....',
            '...ooHhLLhhoo..',
            '..oHhLLhhLRhho.',
            '..oHLhhLHhLhLo.',
            '.oHhLhhHSHhhLo.',
            '.oHHhhoSSSohho.',
            '.oHhHoSeSSeSho.',
            '.oHHhpSESSESho.',
            '..oHHpSeWWeSo..',
            '..oobbSSWWSSo..',
            '...oonpSMMSbo..',
            '....oonpSSbo...',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['chestnut'], **FACE},
        ramps=HAIR_RAMP,
    ),
    # Two tails tied low (face_woman00): the ties at the jaw, a tail two cells wide hanging from each, the far
    # one a row shorter.
    'low-tails': Part(
        rows=(
            '......oooooo.....',
            '....ooHhLLhhoo...',
            '...oHhLLhhLRhho..',
            '...oHLhhHLhhLHo..',
            '..oHHhhHSHhhhHo..',
            '..oHhHoSSSoSSo...',
            '..oHhHoSeSSeSo...',
            '..oHHhpSESSESo...',
            '.ooHhHpSeWWeSoo..',
            'orrhHbbSSWWSSoro.',
            'oHhooonpSMMSbohHo',
            'oLHo.oonpSSbooLho',
            'oHho..........oo.',
            '.oo..............',
        ),
        axis=9,
        past_face=True,
        colors={'o': OUTLINE, **HAIR['chestnut'], 'r': '#e8443a', **FACE},
        ramps=HAIR_RAMP,
    ),
    # Two buns (face_woman32): a ball four cells wide at each upper corner, lit on top, dark at its foot and
    # tied there; a blunt fringe over the whole forehead.
    'double-buns': Part(
        rows=(
            '.ooo.........ooo.',
            'oLLho.......oLRho',
            'ohLhHooooooohLhHo',
            '.oHHroHhLLhhrHHo.',
            '..ooHhLLhLRhLho..',
            '...oHLhhLhhLhHo..',
            '..oHHhhHhhHhhho..',
            '...oHhHhHhHhhho..',
            '..oHhHoSeSSeSo...',
            '..oHHhpSESSESo...',
            '...oSHpSeWWeSo...',
            '...opbbSSWWSSo...',
            '....oonpSMMSbo...',
            '.....oonpSSbo....',
        ),
        axis=9,
        colors={'o': OUTLINE, **HAIR['copper'], 'r': '#15ae67', **FACE},
        ramps=HAIR_RAMP,
    ),
    # To the shoulders with the ends turned out (face_woman16): hair down both sides of the face, and on the
    # neck's row a cell further out on each side, closed below by three cells of outline.
    'flip': Part(
        rows=(
            '.....oooooo....',
            '...ooHhLLhhoo..',
            '..oHhLLhLRhLho.',
            '..oHLhhLhhLhHo.',
            '.oHHhhLhhLhhHo.',
            '.oHhHhhHhoSSho.',
            '.oHHhoSeSSeSho.',
            '.oHhHpSESSESHo.',
            '.oHHhpSeWWeSho.',
            '.oHhHbSSWWSSHo.',
            '.oHHhnpSMMSbho.',
            'oLHhoonpSSboHLo',
            '.ooo.......ooo.',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['honey'], **FACE},
        ramps=HAIR_RAMP,
    ),
    # A blunt bob (face_woman26): a fringe cut straight over the eyes, dark and mid tone alternating along it,
    # hair down both sides of the face to the jaw, a band of light round the crown.
    'blunt-bob': Part(
        rows=(
            '.....oooooo....',
            '...ooHhhhhhoo..',
            '..oHhLLLRLLhho.',
            '..oHLLhLLhLLho.',
            '.oHhhLhhhhLhho.',
            '.oHHhHhHhHhHho.',
            '.oHhHhSeSSeSho.',
            '.oHHhhSESSESHo.',
            '.oHhHhSeWWeSho.',
            '.oHHhbSSWWSSHo.',
            '..oHhnpSMMSbo..',
            '...ooonpSSbo...',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['ink'], **FACE},
        ramps=HAIR_RAMP,
    ),
    # A tail tied on the crown (face_woman28): the band sits on the dome, the tail leaves it backwards and
    # hangs beside the head with a line between, swelling, narrowing and turning out at its end. The head
    # under it is the ponytail's.
    'high-tail': Part(
        rows=(
            '....oooo.........',
            '...oLhrro........',
            '..oLhHooooooo....',
            '..oLhooHhLhhHo...',
            '.ohLoHLLhLRhLho..',
            'oLhHohLhLhhoLhHo.',
            'ohLHoHhhHhohHoho.',
            'oHhLoHhHoSSSSSho.',
            'ohLHoHHoSeSSeSo..',
            '.oHhoHhpSESSESo..',
            '.ohHoSHpSeWWeSo..',
            '.oHoopbbSSWWSSo..',
            'oHo..oonpSMMSbo..',
            '.o....oonpSSbo...',
        ),
        axis=10,
        colors={'o': OUTLINE, **HAIR['crimson'], 'r': '#f7b23b', **FACE},
        ramps=HAIR_RAMP,
    ),
    # Long waves (face_woman12): the back edge goes a cell out and in every two rows down to three rows under
    # the chin, and the tones run in short diagonals.
    'wavy': Part(
        rows=(
            '.....oooooo....',
            '...ooHhLLhhoo..',
            '..oHhLLhLRhLho.',
            '..oHLhHhLhhLho.',
            '.oHhLhHhHHhhHo.',
            '.oHLhoSSoSSSho.',
            'oHhLhoSeSSeSo..',
            'oLhHLpSESSESo..',
            '.oHhLpSeWWeSo..',
            '.oLHhbSSWWSSo..',
            'oHLhHnpSMMSbo..',
            'oLhHoonpSSbo...',
            '.oHLhHo........',
            '.oLhHo.........',
            '..ooo..........',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['rose'], **FACE},
        ramps=HAIR_RAMP,
    ),
    # An afro: the curls' tones (curly) on a ball a row higher than they are and round at its edge instead of
    # going in and out.
    'afro': Part(
        rows=(
            '.....oooooo......',
            '...ooLhHLhLoo....',
            '..oLhHLRhHLhHo...',
            '.oLhHLhHLhLhHLo..',
            '.ohHLhHLhHLhHhLo.',
            'oLhHLhHLhHhLhHLo.',
            'oHLhHLhHhLhHLhHo.',
            'oLhHLhoSSoSSShLo.',
            'ohHLhHoSeSSeSLo..',
            'oLhHLhpSESSESo...',
            '.oHhLHpSeWWeSo...',
            '.oLHobbSSWWSSo...',
            '..oooonpSMMSbo...',
            '.....oonpSSbo....',
        ),
        axis=9,
        colors={'o': OUTLINE, **HAIR['chestnut'], **FACE},
        ramps=HAIR_RAMP,
    ),
    # A fourth set, hair only (docs/pixel-art-study.md, 2.30): outlines unlike the heads above, not after heads of
    # the game, but kept to hair people wear and within the reach of the game's own heads (study/reach.py).
    # apart() below counts how unlike two heads are.
    # Bald on top: the scalp with a patch of light, and what hair is left standing a cell out behind the ear and
    # as one cell at the far temple.
    'bald-crown': Part(
        rows=(
            '....oooooooo...',
            '...oKKKwKKKKo..',
            '..oKKKwwKKKKo..',
            '.oHhkKKKKKKKho.',
            '.oHLhkSSSSSSho.',
            'oHhLhoSeSSeSo..',
            'oHLhHpSESSESo..',
            '.oHhHpSeWWeSo..',
            '..ohbbSSWWSSo..',
            '...oonpSMMSbo..',
            '....oonpSSbo...',
        ),
        axis=8,
        scalp='Kkw',
        colors={'o': OUTLINE, **HAIR['silver'], **SCALP, **FACE},
        ramps=HAIR_RAMP,
    ),
    # Long down the back: four rows under the chin, narrowing to its end, with a side fringe and light running
    # down it in a slant.
    'long-back': Part(
        rows=(
            '.....oooooo....',
            '...ooHhLLhhoo..',
            '..oHhLLhLRhLho.',
            '..oHLhhLhhLhHo.',
            '.oHHhhLhhLhhho.',
            '.oHhHhhHhoSSho.',
            '.oHHhoSeSSeSo..',
            '.oHhLpSESSESo..',
            '.oHLhpSeWWeSo..',
            '.oHhLbSSWWSSo..',
            '.oHLhnpSMMSbo..',
            '.oHhLonpSSbo...',
            '.oHLhHo........',
            '.oHhLho........',
            '.oHLhHo........',
            '..oHho.........',
            '...oo..........',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['navy'], **FACE},
        ramps=HAIR_RAMP,
    ),
    # Two plaits hung forward over the shoulders: each two cells wide, stepping a cell out and back row by
    # row (as the braid does), tied at its end with a tuft under the tie.
    'twin-braids': Part(
        rows=(
            '......oooooo.....',
            '....ooHhLLhhoo...',
            '...oHhLLhhLRhho..',
            '...oHLhhHLhhLHo..',
            '..oHHhhHSHhhhHo..',
            '..oHhHoSSSoSSo...',
            '..oHhHoSeSSeSo...',
            '..oHHhpSESSESo...',
            '..oHhHpSeWWeSooo.',
            '.oLHbbbSSWWSSoLHo',
            'oHLooonpSMMSboHLo',
            '.oLHooonpSSboLHo.',
            'orro.........orro',
            'oHho.........ohHo',
            '.oo...........oo.',
        ),
        axis=9,
        past_face=True,
        colors={'o': OUTLINE, **HAIR['chestnut'], 'r': '#589ed5', **FACE},
        ramps=HAIR_RAMP,
    ),
    # Hair put up: a column two rows high on the crown, wound round with a dark row.
    'beehive': Part(
        rows=(
            '.....ooooo.....',
            '....oLLRLho....',
            '...oHHhHHhHo...',
            '..oohLLhLLhoo..',
            '..oHhhLhhLhhho.',
            '..oHLhhLhhLhHo.',
            '.oHHhhHhhHhhho.',
            '..oHHoSSoSSSho.',
            '.oHhHoSeSSeSo..',
            '.oHHhpSESSESo..',
            '..oSHpSeWWeSo..',
            '..opbbSSWWSSo..',
            '...oonpSMMSbo..',
            '....oonpSSbo...',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['honey'], **FACE},
        ramps=HAIR_RAMP,
    ),
    # A tuft swept up at the front, two rows over the crown, with a spiked hairline.
    'cowlick': Part(
        rows=(
            '.........o.....',
            '........oLo....',
            '.....ooohLRo...',
            '...ooHhLhLLho..',
            '..oHhLLhLRhLho.',
            '..oHLhhLhhLhHo.',
            '.oHHhhHhhHhhho.',
            '..oHHhoHhoHhho.',
            '..oHHoSSoSSSho.',
            '.oHhHoSeSSeSo..',
            '.oHHhpSESSESo..',
            '..oSHpSeWWeSo..',
            '..opbbSSWWSSo..',
            '...oonpSMMSbo..',
            '....oonpSSbo...',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['copper'], **FACE},
        ramps=HAIR_RAMP,
    ),
    # A small tuft tied on the crown, over a blunt fringe.
    'sprout': Part(
        rows=(
            '......oooo.....',
            '.....oLhhLo....',
            '......orro.....',
            '.....oooooo....',
            '...ooHhLLhhoo..',
            '..oHhLLhLRhLho.',
            '..oHLhhLhhLhHo.',
            '.oHHhhHhhHhhho.',
            '..oHhHhHhHhhho.',
            '.oHhHoSeSSeSo..',
            '.oHHhpSESSESo..',
            '..oSHpSeWWeSo..',
            '..opbbSSWWSSo..',
            '...oonpSMMSbo..',
            '....oonpSSbo...',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['honey'], 'r': '#e8443a', **FACE},
        ramps=HAIR_RAMP,
    ),
    # Short and tousled on top (the top is tousled's), long at the nape: a tail four cells wide down the back
    # for three rows under the chin, ending in teeth.
    'mullet': Part(
        rows=(
            '......o..o.....',
            '....oohooLoo...',
            '...oHhhLoLRho..',
            '..oHHhLhhoLhHo.',
            '.oHhLhhHhLhhho.',
            '..oHHhhHLhhLHo.',
            '..oHHoSSoSSSho.',
            '.oHhHoSeSSeSo..',
            '.oHHhpSESSESo..',
            '.oHhHpSeWWeSo..',
            'oHLhHbSSWWSSo..',
            'oLhHonpSMMSbo..',
            'oHLhoonpSSbo...',
            'oLhHLo.........',
            'ohoHo..........',
            '.o.o...........',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['ink'], **FACE},
        ramps=HAIR_RAMP,
    ),
    # A tail tied at the far temple that swings out past the face, three cells at its widest, and narrows to a
    # point beside the cheek.
    'side-tail': Part(
        rows=(
            '.....oooooo.......',
            '...ooHhLLhhoo.....',
            '..oHhLLhLRhLhoooo.',
            '..oHLhhLhhLhHrLho.',
            '.oHHhhHhhHhhhohLHo',
            '..oHHoSSoSSShooLHo',
            '.oHhHoSeSSeSo.ohLo',
            '.oHHhpSESSESo..oHo',
            '..oSHpSeWWeSo...o.',
            '..opbbSSWWSSo.....',
            '...oonpSMMSbo.....',
            '....oonpSSbo......',
        ),
        axis=8,
        past_face=True,
        colors={'o': OUTLINE, **HAIR['rose'], 'r': '#15ae67', **FACE},
        ramps=HAIR_RAMP,
    ),
    # Short behind, with one long lock from the parting down in front of the far cheek to the jaw.
    'forelock': Part(
        rows=(
            '.....oooooo......',
            '...ooHhLLhhoo....',
            '..oHhLLhLRhLho...',
            '..oHLhhLhhLhHo...',
            '.oHHhhLhhLhhHo...',
            '..oHHoSSohLhLho..',
            '.oHhHoSeSSehLhHo.',
            '.oHHhpSESSESLhHo.',
            '..oSHpSeWWeShLHo.',
            '..opbbSSWWSSohLo.',
            '...oonpSMMSbooo..',
            '....oonpSSbo.....',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['navy'], **FACE},
        ramps=HAIR_RAMP,
    ),
    # Fluffy and uneven: two notches in the crown's line, two tips a cell out behind the head, hair to the jaw
    # and one lock in front of the far cheek.
    'fluffy': Part(
        rows=(
            '....oo.ooo.oo....',
            '..oohhohLhohhoo..',
            '.oHhLhLhhLhLhhHo.',
            '.oHLhhLhLhhLhLho.',
            'oLhHLhHhhHhhHLho.',
            '.oHhHhoSSoSSShho.',
            '.oHLhHoSeSSeSoho.',
            'oLhHLhpSESSESoo..',
            '.oHLhHpSeWWeSo...',
            '.oLhHbbSSWWSSo...',
            '..oHhonpSMMSbo...',
            '...oooonpSSbo....',
        ),
        axis=9,
        colors={'o': OUTLINE, **HAIR['honey'], **FACE},
        ramps=HAIR_RAMP,
    ),
    # A flat top: hair three rows high with upright sides, its top a straight line with the corners taken off.
    'flat-top': Part(
        rows=(
            '...oooooooooo..',
            '..oLLhLLhLRhLo.',
            '..ohLhLhhLhLho.',
            '..oHHhHhHhhHHo.',
            '..oHHhoHhoHhho.',
            '..oHHoSSoSSSho.',
            '.oHhHoSeSSeSo..',
            '.oHHhpSESSESo..',
            '..oSHpSeWWeSo..',
            '..opbbSSWWSSo..',
            '...oonpSMMSbo..',
            '....oonpSSbo...',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['ink'], **FACE},
        ramps=HAIR_RAMP,
    ),
    # No hair: the scalp, shaded at the back and with a patch of light on the crown.
    'bald': Part(
        rows=(
            '....oooooooo...',
            '...oKKwwKKKKo..',
            '..oKKwwKKKKKo..',
            '..okKKKKKKKKo..',
            '..okKSSSSSSSo..',
            '..okKpSeSSeSo..',
            '..okKpSESSESo..',
            '..oSkpSeWWeSo..',
            '..opbbSSWWSSo..',
            '...oonpSMMSbo..',
            '....oonpSSbo...',
        ),
        axis=8,
        scalp='Kkw',
        shaved=True,
        colors={'o': OUTLINE, **SCALP, **FACE},
    ),
    # A fifth set, hair only (docs/pixel-art-study.md, 2.31): everyday hair, each a small change of a head above in its
    # fringe, its parting, its length or how it is tied.
    # Parted at the side and swept across: the forehead shows two rows high on the near side, the hair lies over
    # the far half.
    'side-swept': Part(
        rows=(
            '.....oooooo....',
            '...ooHhLLhhoo..',
            '..oHhLLhLRhLho.',
            '..oHLhhLhhLhLo.',
            '..oHHHSSHhLhho.',
            '..oHHoSSSohhho.',
            '.oHhHoSeSSeSo..',
            '.oHHhpSESSESo..',
            '..oSHpSeWWeSo..',
            '..opbbSSWWSSo..',
            '...oonpSMMSbo..',
            '....oonpSSbo...',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['ink'], **FACE},
        ramps=HAIR_RAMP,
    ),
    # Long and parted in the middle: the forehead shows under the parting, three cells and then six; the hair
    # hangs three rows under the chin behind, with nothing in front of the far cheek.
    'long-part': Part(
        rows=(
            '.....oooooo....',
            '...ooHhLLhhoo..',
            '..oHhLLhLRhLho.',
            '..oHLhhLHLhhLo.',
            '.oHHhhHSSSHhho.',
            '.oHhHoSSSSSSho.',
            '.oHHhoSeSSeSo..',
            '.oHhHpSESSESo..',
            '.oHHhpSeWWeSo..',
            '.oHhHbSSWWSSo..',
            '.oHHhnpSMMSbo..',
            '.oHhHonpSSbo...',
            '.oHHhHo........',
            '.oHhHho........',
            '..ooooo........',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['chestnut'], **FACE},
        ramps=HAIR_RAMP,
    ),
    # To the shoulders with the ends turned in: hair down both sides of the face, a cell narrower on the neck's row.
    'lob': Part(
        rows=(
            '.....oooooo....',
            '...ooHhLLhhoo..',
            '..oHhLLhLRhLho.',
            '..oHLhhLhhLhHo.',
            '.oHHhhLhhLhhHo.',
            '.oHhHhhHhoSSho.',
            '.oHHhoSeSSeSho.',
            '.oHhHpSESSESHo.',
            '.oHHhpSeWWeSho.',
            '.oHhHbSSWWSSHo.',
            '.oHHhnpSMMSbho.',
            '..oHhonpSSboo..',
            '...oo..........',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['copper'], **FACE},
        ramps=HAIR_RAMP,
    ),
    # Cut short: no fullness behind the head, a long fringe swept to the far side, the ear showing.
    'pixie': Part(
        rows=(
            '.....oooooo....',
            '...ooHhLLhhoo..',
            '..oHhLLhLRhLho.',
            '..oHLhhLhhLhHo.',
            '..oHHhhHhhHhho.',
            '..oHhHhoSSSSho.',
            '..oHhoSeSSeSo..',
            '..oHhpSESSESo..',
            '..oSHpSeWWeSo..',
            '..opbbSSWWSSo..',
            '...oonpSMMSbo..',
            '....oonpSSbo...',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['rose'], **FACE},
        ramps=HAIR_RAMP,
    ),
    # A short tail tied at the nape, hanging two rows under the chin.
    'low-ponytail': Part(
        rows=(
            '.....oooooo....',
            '...ooHhLLhhoo..',
            '..oHhLLhLRhLho.',
            '..oHLhhLhhLhHo.',
            '.oHHhhHhhHhhho.',
            '..oHHoSSoSSSho.',
            '.oHhHoSeSSeSo..',
            '.oHHhpSESSESo..',
            '.orHhpSeWWeSo..',
            'oLhobbSSWWSSo..',
            'oHLoonpSMMSbo..',
            'oLhooonpSSbo...',
            '.oHo...........',
            '..o............',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['navy'], 'r': '#e8443a', **FACE},
        ramps=HAIR_RAMP,
    ),
    # Half tied up: the lob, with a small tail tied at the back of the crown and hanging behind the head.
    'half-up': Part(
        rows=(
            '..ooo..........',
            '.oLhroooooo....',
            'oHLhoHhLLhhooo.',
            'oLhoHhLLhLRhLho',
            '.ooHLhhLhhLhHo.',
            '.oHHhhLhhLhhHo.',
            '.oHhHhhHhoSSho.',
            '.oHHhoSeSSeSho.',
            '.oHhHpSESSESHo.',
            '.oHHhpSeWWeSho.',
            '.oHhHbSSWWSSHo.',
            '.oHHhnpSMMSbho.',
            '..oHhonpSSboo..',
            '...oo..........',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['honey'], 'r': '#589ed5', **FACE},
        ramps=HAIR_RAMP,
    ),
    # A bun at the nape: a ball two cells wide beside the neck, tied where it meets the head.
    'low-bun': Part(
        rows=(
            '.....oooooo....',
            '...ooHhLLhhoo..',
            '..oHhLLhLRhLho.',
            '..oHLhhLhhLhHo.',
            '.oHHhhHhhHhhho.',
            '..oHHoSSoSSSho.',
            '.oHhHoSeSSeSo..',
            '.oHHhpSESSESo..',
            'oooSHpSeWWeSo..',
            'oLhrbbSSWWSSo..',
            'oHhoonpSMMSbo..',
            '.oo.oonpSSbo...',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['ink'], 'r': '#f7b23b', **FACE},
        ramps=HAIR_RAMP,
    ),
    # A bob to the jaw with a thin fringe: two single cells of hair on the forehead with skin between.
    'air-bangs': Part(
        rows=(
            '.....oooooo....',
            '...ooHhLLhhoo..',
            '..oHhLLhLRhLho.',
            '..oHLhhLhhLhHo.',
            '.oHHhhLhhLhhHo.',
            '.oHhHoShShSSho.',
            '.oHHhoSeSSeSo..',
            '.oHhHpSESSESo..',
            '.oHHhpSeWWeSo..',
            '.oHhHbSSWWSSo..',
            '.oHHhnpSMMSbo..',
            '..oHhonpSSbo...',
            '...oo..........',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['chestnut'], **FACE},
        ramps=HAIR_RAMP,
    ),
    # One plait hung forward over the near shoulder (twin-braids' near one), tied at its end.
    'side-braid': Part(
        rows=(
            '......oooooo....',
            '....ooHhLLhhoo..',
            '...oHhLLhLRhLho.',
            '...oHLhhLhhLhHo.',
            '..oHHhhHhhHhhho.',
            '...oHHoSSoSSSho.',
            '..oHhHoSeSSeSo..',
            '..oHHhpSESSESo..',
            '..oHhHpSeWWeSo..',
            '.oLHbbbSSWWSSo..',
            'oHLooonpSMMSbo..',
            '.oLHooonpSSbo...',
            'orro............',
            'oHho............',
            '.oo.............',
        ),
        axis=9,
        colors={'o': OUTLINE, **HAIR['copper'], 'r': '#15ae67', **FACE},
        ramps=HAIR_RAMP,
    ),
    # A short perm: the crown's line notched, the back edge a cell out and in, one curl down on the forehead.
    'short-perm': Part(
        rows=(
            '.....oo.ooo....',
            '...ooLhoLhHoo..',
            '..oLhHLhhLhLho.',
            '.ohLhHhLhHhLho.',
            '..oHLhHhLhHhLo.',
            '.oHhHoShoSSSho.',
            '.oHhHoSeSSeSo..',
            '.oHHhpSESSESo..',
            '..oSHpSeWWeSo..',
            '..opbbSSWWSSo..',
            '...oonpSMMSbo..',
            '....oonpSSbo...',
        ),
        axis=8,
        colors={'o': OUTLINE, **HAIR['honey'], **FACE},
        ramps=HAIR_RAMP,
    ),
}


def apart(a: str, b: str) -> int:
    """
    How unlike two heads of HEADS are, whatever their colours: the cells, laid mouth on mouth, that are
    not of the same kind in both (nothing, outline, hair or hat, skin or scalp, something worn on the
    face). Two heads that differ in their hair's colour only are 0 apart.
    """
    def kinds(part: Part) -> dict[tuple[int, int], str]:
        mouth = next(y for y, row in enumerate(part.rows) if 'M' in row)
        skin = set(SKIN) | set(FACE) | set(part.scalp)
        return {(x - part.axis, y - mouth): 'line' if ch == 'o' else 'skin' if ch in skin else 'worn' if ch in part.face_only else 'hair'
                for y, row in enumerate(part.rows) for x, ch in enumerate(row) if ch != '.'}
    one, other = kinds(HEADS[a]), kinds(HEADS[b])
    return sum(one.get(cell) != other.get(cell) for cell in set(one) | set(other))

@dataclass(frozen=True)
class Top:
    """
    An original top. `panel` is the torso between the arms, one entry per row from the
    shoulders (3 rows below the mouth) to the hem: the two back columns, the three columns
    under the mouth, the two front columns. Colour roles: l light, m mid, d dark cloth, a the
    half shade between d and m and i the sheen half a step above l (unless set, the colours
    shading.py gives those cells), plus the top's own details. _assemble_top adds the neck,
    the arms and the outline. The light tone is a small lift, about 1.2 times the mid tone's
    brightness: Pocket Academy 3 lights its cloth narrowly (the brightest tenth of a top's main
    cloth is a median 1.17 times its median brightness; study/paint.py, `lift`), and a light
    tone much brighter than that reads with the shirt as the top's highlight.

    The panels light the chest, their third and fourth rows, beside the shirt or across a tee,
    with a sheen there. Pocket Academy 3's torso is about as bright from the shoulders down
    to the waist (a row's mean is 1.01 to 1.07 times the main cloth's median) and lit most on
    the chest: on the third row a median six in ten of the cloth cells are lit, on the first
    row three in ten. The row above the hem is mid tone with a half shade on the back side
    (0.88), and the hem is drawn in the cloth's line tone 'v' (0.45 to 0.55 on its trousered
    figures), dark and half shade under the middle; shading.py adds no slope to the torso.
    Neighbouring cells are mostly one tone or a large step apart, a light cell beside a fold
    in half shade or dark, seldom light beside mid (docs/pixel-art-study.md, 2.13).

    A detail is a material of its own with a light and a dark role and a ramp of its own in
    `ramps`, so shading.py gives it in-between tones too: U/u a shirt or tee, T/t a tie, bow,
    neckerchief or drawstrings, K/k buttons. Pocket Academy 3's tops have a median of two
    such materials of three or more cells besides the main cloth, of three tones each: a
    shirt of 6 to 17 cells in the three middle columns of the first rows, lighter on the side
    away from the face, and a tie or bow of 3 to 9 cells between them, both darker going down
    (docs/pixel-art-study.md, 2.13).
    """
    colors: dict[str, str]
    panel: tuple[tuple[str, str, str], ...]
    sleeves: str = 'long'   # 'long' or 'short' (bare arms below the shoulder)
    # What parts a hanging arm from the torso: 'cloth' is the cloth's line tone 'v', a tone
    # darker than its dark tone (LINE of 'd' unless the top sets it); 'outline' is the outline
    # colour, for cloth too light to draw a line with.
    seams: str = 'cloth'
    # Square shoulders, as Pocket Academy 3 draws 13 of its 52 outfits (its sports kits, band
    # uniform and overalls among them; 32 have neither trait, 7 one): the wide arm is at full
    # width a row earlier, on the shoulder's third row, and seen from behind the far arm is as
    # wide as the near one, the hands closed by the outline. Short sleeves end on that row on
    # both arms, a cuff with the hand line beside it (see _assemble_top).
    square: bool = False
    yoke: bool = True       # the shoulders reach up beside the neck: the neck row's ends are cloth
    # Sloped shoulders, as Pocket Academy 3 draws its girls: the row under the neck is no wider
    # than the neck row, the thin arm reaches full width a row later, and the wide arm is
    # parted from the torso by the outline. The neck row keeps no yoke on the thin arm's side.
    slope: bool = False
    hand: int = 1           # rows of a hanging hand (Pocket Academy 3: 1 on its trousers, 2 on its skirts)
    ramps: tuple[str, ...] = ('dml',)   # see Part.ramps
    # Two lines have colour roles of their own, which a top may set in `colors`. 'h' closes a
    # hanging hand: the red-brown skin line 'n' unless set. 'f' is the torso's edge where an
    # arm is behind it or raised off it: unless set, the same line as `seams`.
    # These defaults are what Pocket Academy 3 draws (study/replica.py rebuilds its outfits
    # with them).


# Builds: (back arm px, back panel columns, front panel columns, front arm px). The body is
# 11, 13 or 15 px wide at the hands. Of the 25 surveyed figures that stand with both arms
# down, 13 are 13 px wide there and 6 are 14 px; 12% are 11 px or less and 12% 15 px or more.
BUILDS: dict[str, tuple[int, int, int, int]] = {
    'slim': (1, 1, 1, 1),
    'regular': (2, 2, 1, 1),
    'broad': (2, 2, 2, 2),
}
# Poses: (back arm, front arm, legs). An arm hangs down, is held out from the hip (hands three
# rows higher and two pixels further out), or is raised beside the head. Of the surveyed
# standing figures about six in ten have both arms down, one in seven an arm held out and
# one in eight an arm raised (survey.py, arm_pose).
#
# The walking cells, read on the walk and run clips of Pocket Academy 3 (two outfits, front and
# back; docs/pixel-art-study.md 2.12). They come as a pair and never mix:
#   stride  the legs wide apart, two pixels wider than standing on the side away from the face,
#           one foot off the floor with a black row under it. The wide arm swings across the
#           torso, its hand as high as a hanging hand and three pixels further in; the other
#           arm is out of sight.
#   step    the feet together, a pixel narrower than standing, the lifted one in front of the
#           other. Both arms are held out.
# In both the torso is a row shorter than a standing one: the neck is a row lower and the hem
# stays. A swinging arm is 'fore' or 'aft' of the body; the one between the viewer and the
# torso is drawn over it, the other is hidden, so the wide arm shows in both views.
# Seen from behind the legs are drawn differently, with both feet on the floor: the stride is
# an even straddle that stays within the standing band, the step two narrow feet one behind
# the other. The front view's lifted foot and the black row under it do not appear.
#
# The run's two airborne cells are drawn AIR rows off the floor, over the standing band, and
# only from the front:
#   leap    the knees apart, parted by a notch of outline at the crotch. The foot on the
#           side the figure faces is a whole shoe seen from the side, four pixels long, with
#           a row of outline over its instep that parts it from the leg; the other hangs
#           behind its leg, two pixels wide. One arm is out and the other bent, the fist
#           beside the chin.
#   split   the legs flung wide, level with each other, an outline under the crotch and
#           between the near shoe and its leg; the feet as in the leap.
# (Read on outfits whose outline, cloth and shoes are of different colours; on the dark
# uniforms the trousers cannot be told from the outline.)
POSES: dict[str, tuple[str, str, str]] = {
    'stand': ('down', 'down', 'stand'),
    'open': ('out', 'out', 'stand'),
    'stride': ('fore', 'aft', 'stride'),
    'step': ('out', 'out', 'step'),
    'leap': ('flung', 'bent', 'leap'),
    'split': ('across', 'aft', 'split'),
    'wave': ('down', 'up', 'stand'),
    'cheer': ('up', 'up', 'stand'),
    'reach': ('down', 'forward', 'stand'),  # one arm straight out at shoulder height: on a keyboard, a counter
    'hold': ('down', 'palm', 'stand'),
    'hold-stride': ('down', 'palm', 'stride'),
    'hold-step': ('down', 'palm', 'step'),
}
ARM_RISE = {'up': 3, 'bent': 2, 'flung': 1}  # rows an arm reaches above the neck row
# The skin of a hanging bare arm under a square short sleeve, by rows above the hem (1 is the
# hand), from the seam outwards: as Pocket Academy 3's three football kits light it, cell for
# cell (body34, body36, body39). Seen from behind, the far arm is in shadow under its sleeve.
KIT_ARMS = {
    'front 2': {3: 'SS', 2: 'pW', 1: 'bp'},
    'front 1': {3: 'S', 2: 'S', 1: 'b'},
    'back near': {3: 'SS', 2: 'bS', 1: 'Sp'},
    'back far': {3: 'IS', 2: 'pW', 1: 'bp'},
}
AIRBORNE = ('leap', 'split')     # leg cells drawn off the floor
AIR = 4                          # rows between the band and the feet of an airborne cell

TOPS: dict[str, Top] = {
    'post': Top(
        colors={'l': '#668ce2', 'm': '#4166b0', 'd': '#2c3d7a', 'B': '#683f2c', 'L': '#eaac63', 'W': '#fff0cb'},
        panel=(
            ('lB', 'WmW', 'mm'), ('ll', 'BWW', 'mm'), ('ll', 'mBm', 'mm'),
            ('lm', 'mmB', 'md'), ('mm', 'mLL', 'LL'), ('am', 'mLB', 'BL'), ('vv', 'vBB', 'BB'),
        ),
    ),
    'raincoat': Top(
        colors={'l': '#ffdb60', 'm': '#f7af32', 'd': '#b85c23', 'W': '#fff9d3', 'B': '#37436a'},
        panel=(
            ('iW', 'WdW', 'Wl'), ('ll', 'WBW', 'mm'), ('ll', 'ldl', 'lm'),
            ('lm', 'mBm', 'mm'), ('WW', 'WdW', 'WW'), ('am', 'mBm', 'ma'), ('vv', 'vvv', 'vv'),
        ),
    ),
    'panda': Top(
        colors={'l': '#677861', 'm': '#49634d', 'd': '#263e35', 'B': '#302737', 'T': '#fff8e2'},
        sleeves='short',
        panel=(
            ('lm', 'ddd', 'mm'), ('lB', 'lll', 'mB'), ('lT', 'TTT', 'mT'),
            ('mT', 'BTB', 'mT'), ('mm', 'TBT', 'md'), ('am', 'mmm', 'ma'), ('vv', 'aaa', 'vv'),
        ),
    ),
    'racing': Top(
        colors={'l': '#eb6350', 'm': '#bb3634', 'd': '#732031', 'B': '#2b2839', 'T': '#fff9ed'},
        panel=(
            ('TT', 'BBB', 'TT'), ('ll', 'mTm', 'mm'), ('BT', 'BTB', 'BT'),
            ('TB', 'TBT', 'TB'), ('mm', 'mTm', 'md'), ('am', 'mTm', 'ma'), ('vv', 'vvv', 'vv'),
        ),
    ),
    'diner': Top(
        colors={'l': '#df7160', 'm': '#b94442', 'd': '#822134', 'W': '#fff8df', 'B': '#312339'},
        panel=(
            ('lW', 'WBW', 'Wm'), ('lm', 'BBB', 'mm'), ('lm', 'WBW', 'mm'),
            ('am', 'WWW', 'ma'), ('mm', 'WBW', 'mm'), ('dd', 'WWW', 'dd'), ('vv', 'vvv', 'vv'),
        ),
    ),
    'workwear': Top(
        colors={'l': '#557ab3', 'm': '#3a588a', 'd': '#1c365d', 'Y': '#ffcf49', 'W': '#fff7cf'},
        panel=(
            ('lY', 'ldl', 'Ym'), ('lY', 'ldl', 'Ym'), ('lY', 'mdm', 'Ym'),
            ('YY', 'YYY', 'YY'), ('WW', 'WWW', 'WW'), ('mm', 'mdm', 'mm'), ('vv', 'vvv', 'vv'),
        ),
    ),
    'wrap': Top(
        colors={'l': '#bc80ad', 'm': '#96589a', 'd': '#69356b', 'W': '#fff4db', 'R': '#b52b4e', 'Y': '#ffd376'},
        slope=True, hand=2,
        panel=(
            ('lW', 'mmm', 'mW'), ('ll', 'Wmm', 'Wm'), ('ll', 'mWW', 'mm'),
            ('lm', 'mWm', 'md'), ('RR', 'RRR', 'RR'), ('YY', 'YYY', 'YY'), ('vv', 'RRR', 'vv'),
        ),
    ),
    'jacket': Top(
        colors={'l': '#559a7d', 'm': '#357564', 'd': '#244753', 'W': '#fff6de', 'Y': '#ffc055'},
        panel=(
            ('WW', 'mWm', 'WW'), ('lm', 'mWm', 'mm'), ('lm', 'mWY', 'mY'),
            ('lm', 'mWY', 'mY'), ('mm', 'mWm', 'md'), ('WW', 'WWW', 'WW'), ('vv', 'vvv', 'vv'),
        ),
    ),
    'knit': Top(
        colors={'l': '#e7866a', 'm': '#c84a50', 'd': '#92273d', 'W': '#fff6df'},
        panel=(
            ('lm', 'ddd', 'mm'), ('il', 'lll', 'lm'), ('Wl', 'mWm', 'mW'),
            ('lW', 'WmW', 'Wm'), ('Wl', 'mWm', 'mW'), ('am', 'mmm', 'ma'), ('vv', 'aaa', 'vv'),
        ),
    ),
    'duck': Top(
        colors={'l': '#6086bd', 'm': '#445fa1', 'd': '#2d3873', 'Y': '#ffdb4d', 'B': '#4a2733', 'T': '#f78b28'},
        sleeves='short',
        panel=(
            ('lm', 'ddd', 'mm'), ('ll', 'mYY', 'mm'), ('ll', 'mYB', 'mT'),
            ('lY', 'YYY', 'mm'), ('mm', 'YYY', 'md'), ('am', 'mmm', 'ma'), ('vv', 'aaa', 'vv'),
        ),
    ),
    'apron': Top(
        colors={'l': '#73bbae', 'm': '#40948d', 'd': '#21525c', 'T': '#fff2cf', 't': '#be9964'},
        ramps=('dml', 'tT'), sleeves='short',
        panel=(
            ('lT', 'mmm', 'Tm'), ('lT', 'lml', 'Tm'), ('mT', 'TTT', 'Tm'),
            ('mT', 'ttt', 'Tm'), ('dT', 'tTt', 'Td'), ('dt', 'TTT', 'td'), ('vv', 'ttt', 'vv'),
        ),
    ),
    'scarf': Top(
        colors={'l': '#7882a0', 'm': '#545d83', 'd': '#353456', 'T': '#ffcc59', 't': '#c36828'},
        ramps=('dml', 'tT'), hand=2,
        panel=(
            ('TT', 'TTT', 'TT'), ('tt', 'ttT', 'Tt'), ('il', 'mTm', 'tm'),
            ('ll', 'mTT', 'md'), ('lm', 'mtt', 'md'), ('am', 'mmm', 'ma'), ('vv', 'aaa', 'vv'),
        ),
    ),
    'vest': Top(
        colors={'l': '#c76f46', 'm': '#994332', 'd': '#582632', 'T': '#fff8e1', 't': '#dbcbaa'},
        ramps=('dml', 'tT'), sleeves='short',
        panel=(
            ('Tl', 'TTT', 'lT'), ('tl', 'mTm', 'lt'), ('ml', 'mdm', 'lm'),
            ('lm', 'mTm', 'md'), ('mt', 'mdm', 'td'), ('am', 'mTm', 'ma'), ('vv', 'vav', 'vv'),
        ),
    ),
    'cardigan': Top(
        # Over a white shirt, a bow under the collar.
        colors={
            'l': '#df9934', 'm': '#c87a24', 'd': '#7a3e12', 'U': '#f6efe0', 'u': '#cfc4b0',
            'T': '#d23a30', 't': '#8a1e24',
        },
        ramps=('dml', 'uU', 'tT'),
        panel=(
            ('lm', 'TtT', 'mm'),
            ('lo', 'UtU', 'mm'),
            ('io', 'UUU', 'ml'),
            ('lo', 'UUu', 'mm'),
            ('mo', 'Uuu', 'md'),
            ('ao', 'uuu', 'ma'),
            ('vv', 'avv', 'vv'),
        ),
        slope=True,
        hand=2,
    ),
    'hoodie': Top(
        # Zipped open over a light grey tee, a drawstring on each side of the opening. Details
        # go in the three middle columns: the regular build shows only the outer front column.
        colors={
            'l': '#6cbc50', 'm': '#48a838', 'd': '#2a6630', 'U': '#c2c6d0', 'u': '#8e92a2',
            'T': '#f4f2e6', 't': '#c4c0b0',
        },
        ramps=('dml', 'uU', 'tT'),
        panel=(
            ('ml', 'TUT', 'lm'),
            ('la', 'TUT', 'mm'),
            ('ai', 'tUt', 'll'),
            ('al', 'lUl', 'lm'),
            ('am', 'mUm', 'mm'),
            ('ao', 'oUo', 'om'),
            ('vv', 'dad', 'vv'),
        ),
    ),
    'chef-coat': Top(
        # A neckerchief knotted under the chin, two rows of buttons.
        colors={
            'l': '#ffffff', 'm': '#f0f0ea', 'd': '#d6dae4', 'K': '#9aa2b8', 'k': '#5c6278',
            'T': '#d23030', 't': '#8c1c22',
        },
        ramps=('dml', 'tT', 'kK'),
        panel=(
            ('mT', 'TTT', 'mm'),
            ('dK', 'tTt', 'mm'),
            ('dm', 'mmm', 'md'),
            ('dK', 'mmK', 'md'),
            ('dm', 'mmm', 'md'),
            ('dK', 'mmK', 'md'),
            ('dd', 'ddd', 'dd'),
        ),
        seams='outline',
    ),
    'blazer': Top(
        # Open down to the fourth row over a white shirt and a tie.
        colors={
            'l': '#6488d2', 'm': '#4a72c4', 'd': '#28448c', 'U': '#f6f2e8', 'u': '#c4c2c0',
            'T': '#e08a22', 't': '#9c4c14',
        },
        ramps=('dml', 'uU', 'tT'),
        panel=(
            ('mo', 'UTU', 'ol'),
            ('lo', 'UTu', 'om'),
            ('mo', 'utu', 'ol'),
            ('mi', 'oto', 'lm'),
            ('am', 'mom', 'mm'),
            ('am', 'mdm', 'mm'),
            ('vv', 'dad', 'vv'),
        ),
    ),
    'striped-tee': Top(
        colors={'l': '#e0564f', 'm': '#d43c3c', 'd': '#8c2030', 'w': '#fff6e8', 'x': '#d8c4b4'},
        ramps=('dml', 'xw'),
        panel=(
            ('lm', 'ppp', 'mm'),
            ('xw', 'www', 'wx'),
            ('ml', 'lil', 'md'),
            ('xw', 'www', 'wx'),
            ('mm', 'mmm', 'md'),
            ('xw', 'www', 'wx'),
            ('vv', 'avv', 'vv'),
        ),
        sleeves='short',
        slope=True,
        hand=2,
    ),
    'kit': Top(
        # A football shirt as Pocket Academy 3's four kits are built (study/replica.py, the kits
        # group): a V neck of trim with the skin in it, its point on the second row, a band of
        # trim across the chest, short square sleeves. Its last two rows lie under the shorts.
        # Unlike the school wear the kits are not lit on the chest: their main cloth is one flat
        # tone (no lift on three of the four), darkened down the back column under the chest
        # and in the front column's last row (study/paint.py's reading: mid 0.53 to 0.70 of
        # the cloth, dark 0.19 to 0.31, light none). The bare arms are closed in the dark brown
        # those kits draw them in, not the red-brown, and the arms are parted from the torso by a
        # dark slate line, not the cloth's own: two of the kits draw their seams in it, the
        # other two in the outline, and all four end the wide shoulder's last row in it.
        colors={
            'l': '#ec6c26', 'm': '#d2561a', 'd': '#8a3212', 'T': '#34467e', 't': '#24305e',
            'h': '#522f23', 'v': '#363645',
        },
        ramps=('dml', 'tT'),
        panel=(
            ('mm', 'TbT', 'mm'),
            ('mm', 'mTm', 'mm'),
            ('tT', 'TTT', 'mT'),
            ('am', 'mmm', 'mm'),
            ('dm', 'mmm', 'ma'),
            ('dm', 'mmm', 'ma'),
            ('vv', 'avv', 'vv'),
        ),
        sleeves='short',
        square=True,
    ),
    # ---- A second set (docs/pixel-art-study.md 2.28). Each is a kind of top Pocket Academy 3 has, laid out
    # on the panel the way the outfit named beside it is, in that outfit's own colours.
    'sweater': Top(
        # A pale knit over a shirt whose collar points show, the neckline in half shade and one band of
        # another colour low on the chest (bodyT04: lilac, with the magenta of its belt).
        colors={
            'l': '#d9baf3', 'm': '#c39ce6', 'd': '#a676c7', 'U': '#f6efe0', 'u': '#cfc4b0',
            'T': '#e11f72', 't': '#812551',
        },
        ramps=('dml', 'uU', 'tT'),
        panel=(
            ('lm', 'UaU', 'mm'),
            ('lm', 'aaa', 'mm'),
            ('il', 'lll', 'lm'),
            ('ml', 'lml', 'md'),
            ('tT', 'TTT', 'Tt'),
            ('am', 'mmm', 'ma'),
            ('vv', 'avv', 'vv'),
        ),
    ),
    'lab-coat': Top(
        # A white coat worn open over a sage jumper and an amber tie, a pen in the breast pocket on
        # the side away from the face. The front of the coat is white ('i') and lies against the
        # jumper with no line between them; the sleeves and the column beside the back seam are a
        # cool grey, this top's cloth ramp, so the arms read apart from the front. The coat ends
        # on the row over the hem, which is its shadow on the trousers. Too light to draw a line
        # with: the seams are the outline's.
        colors={
            'l': '#d4d6e2', 'm': '#c0c3d2', 'd': '#a5a9c0', 'i': '#f3f3f0', 'U': '#4f9a6c', 'u': '#35704c',
            'T': '#f2a52e', 't': '#b86a12', 'K': '#8d93a8', 'k': '#4a4e5e', 'v': '#22232b',
        },
        ramps=('dml', 'uU', 'tT', 'kK'),
        panel=(
            ('li', 'UTU', 'ii'),
            ('li', 'UtU', 'ii'),
            ('lT', 'UtU', 'ii'),
            ('li', 'UUU', 'ii'),
            ('li', 'uUu', 'ii'),
            ('ii', 'uuu', 'ii'),
            ('vk', 'KvK', 'kk'),
        ),
        seams='outline',
        hand=2,
    ),
    'tracksuit': Top(
        # A zipped jacket (body21): the zip a dark line down the middle from an open collar, a line of
        # white piping down the back shoulder, square shoulders.
        colors={
            'l': '#0073d8', 'm': '#0061b8', 'd': '#003f79', 'T': '#d7ecff', 't': '#c2c6d0',
        },
        ramps=('dml', 'tT'),
        panel=(
            ('Tm', 'dpd', 'mm'),
            ('Tl', 'ldl', 'lm'),
            ('Tl', 'ldl', 'lm'),
            ('Ti', 'ldl', 'lm'),
            ('Tm', 'mdm', 'md'),
            ('Ta', 'mdm', 'ma'),
            ('vv', 'avv', 'vv'),
        ),
        square=True,
    ),
    'sailor': Top(
        # A sailor blouse (body08): a navy collar over the shoulders that closes to a point on the
        # second row, the skin in it, and a red scarf knotted under the point with an end hanging.
        # Worn with a skirt, so sloped and with a two-row hand.
        colors={
            'l': '#ffffff', 'm': '#ece0e6', 'd': '#c3b8c1', 'K': '#485a79', 'k': '#364154',
            'T': '#ee7080', 't': '#c14c5e',
        },
        ramps=('dml', 'kK', 'tT'),
        panel=(
            ('KK', 'KpK', 'Kk'),
            ('lK', 'KTK', 'Km'),
            ('ll', 'lTl', 'lm'),
            ('il', 'ltl', 'lm'),
            ('lm', 'mmm', 'md'),
            ('dm', 'mmm', 'md'),
            ('dd', 'ddd', 'dd'),
        ),
        seams='outline',
        slope=True,
        hand=2,
    ),
    'overalls': Top(
        # A bib and straps over a short-sleeved tee (body51): the straps beside the neck, the bib five
        # wide from the third row with the tee at its sides, a pocket in its middle. The bib runs on
        # into the trousers, so there is no hem line across it.
        colors={
            'l': '#ffc108', 'm': '#e29707', 'd': '#8f5504', 'T': '#288eff', 't': '#0058fc',
        },
        ramps=('dml', 'tT'),
        panel=(
            ('lm', 'TpT', 'mm'),
            ('lm', 'TmT', 'mm'),
            ('mT', 'TTT', 'Tm'),
            ('mT', 'TtT', 'Td'),
            ('mT', 'TTT', 'Td'),
            ('at', 'TTT', 'ta'),
            ('vt', 'ttt', 'tv'),
        ),
        sleeves='short',
    ),
    'gakuran': Top(
        # The boys' school jacket (body00): a stand collar closed at the neck, gold buttons down the
        # middle on every other row.
        colors={
            'l': '#736b5d', 'm': '#5a5349', 'd': '#3a352c', 'K': '#f9dd26', 'k': '#cfac2e',
        },
        ramps=('dml', 'kK'),
        panel=(
            ('lm', 'aaa', 'mm'),
            ('lm', 'mKm', 'mm'),
            ('il', 'lll', 'lm'),
            ('ml', 'mKm', 'md'),
            ('mm', 'mmm', 'md'),
            ('am', 'mKm', 'ma'),
            ('vv', 'avv', 'vv'),
        ),
    ),
}


def _assemble_top(top: Top, build: str = 'regular', pose: str = 'stand', swap_arms: bool = False) -> Part:
    """
    The body part of `top` for a build and a pose, facing right; `swap_arms` draws it as a
    back view needs it. The layout follows the surveyed standing figures and, pixel for
    pixel where its outfits agree, the body cells of Pocket Academy 3 (study/replica.py):
    - a neck row: the shoulders' outline and the neck under the chin (`top.yoke`: its ends
      are cloth);
    - shoulders a pixel narrower than the arms, then the sleeve and the hand at full width.
      The line between arm and torso is `top.seams`: beside a wide arm it starts on the
      shoulder's second row, beside a thin one two rows lower, under dark cells, and a dark
      cell beside a cloth line eases to the half shade 'a'. A hanging sleeve is light down to
      its last row, the cuff, which is half shade across; on the row above it a wide arm's
      inner column, and a thin arm seen from behind, are mid tone (Pocket Academy 3's cuffs
      are a median 11.5 below their cloth's median in CIELAB L*; the dark tone is 18 to 23). The
      neck row ends over the thin arm in the cloth's line, where the seams are one. A hanging
      hand is `top.hand` rows, the
      last the row above the hem, and is closed by the hand line 'h'; a hand held out or
      raised is two rows and closed by the outline. `top.slope` draws the shoulders sloped;
    - a hem with rounded corners. About a quarter of the cells inside a surveyed top are the
      outline colour (lapels, the edge of an open jacket, a hem or belt line), so the panels
      draw those with 'o';
    - seen from behind the torso is a column narrower, the near arm is parted from it by the
      outline on every row and the far arm is at full width a row earlier.
    """
    arm_b, n_back, n_front, arm_f = BUILDS[build]
    back_pose, front_pose, legs_pose = POSES[pose]
    if swap_arms:  # a back view: the pose's front arm is the wide one
        back_pose, front_pose = front_pose, back_pose
        n_front = max(n_front - 1, 0)
    short = top.sleeves == 'short'
    sep_b = arm_b + 1                         # the column between back arm and torso
    t0 = sep_b + 1                            # first torso column
    width = n_back + 3 + n_front              # torso width
    sep_f = t0 + width                        # the column between torso and front arm
    axis = t0 + n_back + 1
    last = len(top.panel)                     # the hem row; row 0 is the neck row
    cells: dict[tuple[int, int], str] = {}

    neck = (arm_b, sep_f + swap_arms)          # the neck row's ends
    for x in range(neck[0], neck[1] + 1):      # neck row: the shoulders' outline, the neck under the chin
        cells[x, 0] = 'n' if axis - 1 <= x <= axis + 1 else 'o'
    if top.yoke:
        cells[sep_b, 0] = 'l'
        if not top.slope:
            cells[sep_f, 0] = 'v' if top.seams == 'cloth' else 'd'
    for r, (back, centre, front) in enumerate(top.panel, start=1):
        for k, ch in enumerate(back[len(back) - n_back:] + centre + front[len(front) - n_front:]):
            cells[t0 + k, r] = ch

    def put(side: int, sep: int, shape: dict[tuple[int, int], str]) -> None:
        # (columns outwards from the seam, row) -> role; negative columns lie on the torso.
        for (k, r), ch in shape.items():
            cells[sep + side * k, r] = ch

    def arm_down(side: int, sep: int, px: int, early: bool) -> None:
        outer = sep + side * (px + 1)
        cuff = last - top.hand - 1            # the sleeve's last row, over the hand
        start = 4 if px == 2 and not (swap_arms or top.square) else 3   # the first row at full width
        if top.slope:
            start = max(start, 4)
        outlined = top.slope and px == 2      # a sloped top's wide arm is parted by the outline
        kit = short and top.square            # the sleeve ends on the first full row
        hand_line = 'o' if swap_arms and top.square else 'h'
        for r in range(1, start):             # the shoulder
            if outlined and r > 1 + swap_arms:
                cells[sep, r] = 'o'
            elif swap_arms and side > 0 and px == 1 and not short and top.seams == 'cloth':
                # Seen from behind, the far arm's seam is dark from the shoulder down (Pocket
                # Academy 3: 6 to 8 in 10 of its backs); it is kept level with the torso.
                cells[sep, r] = 'd'
            elif r == 1:
                cells[sep, r] = 'l'
            elif px == 2 and not (swap_arms or short):
                # Under the wide arm's shoulder the seam starts at once: Pocket Academy 3 draws it
                # on the shoulder's rows too, in the cloth's line or the outline, as below.
                cells[sep, r] = 'o' if top.seams == 'outline' else 'v'
                if cells.get((sep - side, r)) == 'd':
                    cells[sep - side, r] = 'a'
            else:
                cells[sep, r] = 'm' if side < 0 else 'd'
            for k in range(1, px):
                cells[sep + side * k, r] = 'l'
            # Over a short sleeve the wide shoulder's last row ends in the cloth's line.
            cells[sep + side * px, r] = 'v' if kit and px == 2 and r == start - 1 and not swap_arms else 'o'
        if top.slope:                         # the row under the neck ends where the neck row does
            end = neck[0] if side < 0 else neck[1]
            for x in range(sep, end, side):
                cells[x, 1] = 'l'
            cells[end, 1] = 'o'
            for k in range(1, px + 1):
                if side * (sep + side * k - end) > 0:
                    cells.pop((sep + side * k, 1), None)
        if early:                             # its last row is at full width already
            cells[sep + side * px, start - 1] = 'l'
            cells[outer, start - 1] = 'o'
        for r in range(start, last):
            hand = r >= last - top.hand
            if kit:
                # The cuff, then bare skin lit as Pocket Academy 3 lights its sports kits' arms
                # (KIT_ARMS). From the front the hand line runs down the arm from the cuff and the
                # seam is the top's, with the outline beside the thin hand; from behind the outline
                # closes both arms and parts them from the torso under the near cuff.
                if swap_arms:
                    line = 'v' if r == start and side < 0 and top.seams == 'cloth' else 'o'
                else:
                    line = 'o' if top.seams == 'outline' or (hand and px == 1) else 'v'
                cells[sep, r] = line
                if line == 'v' and cells[sep - side, r] == 'd':
                    cells[sep - side, r] = 'a'
                tones = KIT_ARMS['back near' if side < 0 else 'back far'] if swap_arms else KIT_ARMS[f'front {px}']
                for k in range(px):
                    cells[sep + side * (k + 1), r] = 'a' if r == start else tones.get(last - r, 'S' * px)[k]
                cells[outer, r] = hand_line
                continue
            bare = short and px == 2          # a bare wide arm: the hand line closes all of it
            if swap_arms:
                line = 'o' if px == 2 or r > 3 or short or top.seams == 'outline' else 'd' if side > 0 else 'v'
            elif top.seams == 'outline' or short:
                line = 'h' if hand or bare else 'o'
            else:
                # A thin arm on the side away from the face keeps an outline.
                line = 'h' if hand and px == 2 else 'o' if (px == 1 and side < 0) or outlined else 'v'
                if line == 'v' and px == 1 and r == start:
                    line = 'd'                # a thin arm's seam starts a row lower, under a dark cell
            cells[sep, r] = line
            beside = cells[sep - side, r]             # one line, not two: the dark beside it eases to the half shade
            if line == 'v' and beside == 'd':
                cells[sep - side, r] = 'a'
            elif line in 'oh' and beside == 'o':
                cells[sep - side, r] = 'd'
            for k in range(px):               # from the seam outwards
                if short:
                    ch = 'p' if r == last - 1 or (r == last - 2 and k == 0 and px == 2) else 'S'
                elif hand:
                    ch = 'S'
                elif r == cuff:
                    ch = 'a'
                elif px == 1 and side < 0:    # a thin arm on the side away from the face
                    ch = 'm'
                elif r == cuff - 1 and (k == 0 if px == 2 else swap_arms):
                    ch = 'm'
                else:
                    ch = 'l'
                cells[sep + side * (k + 1), r] = ch
            closing = hand or (bare and r == last - 2)
            # A hand two rows tall: over its upper row only the wide hand seen from the front is closed by the hand line.
            if hand and not bare and r < last - 1:
                closing = px == 2 and not swap_arms
            cells[outer, r] = hand_line if closing and (px == 2 or not swap_arms) else 'o'
        # Under the hand. Seen from behind the hem runs on under the near arm's seam (and under
        # a broad build's far arm, but not a square top's, whose far arm the outline closes).
        cells[sep, last] = 'd' if swap_arms and px == 2 and not (top.square and side > 0) else 'o'
        for k in range(1, px + 1):
            cells[sep + side * k, last] = hand_line if not swap_arms or k == px == 2 else 'o'

    def arm_out(side: int, sep: int, px: int, apart: bool = False) -> None:
        # Held out from the hip; the hand ends three rows above the hem. Under the arm the
        # torso's edge is in shade. Seen from behind the near arm is a pixel clear of the
        # torso (`apart`) and the far one has no seam.
        sleeve = 'S' if short else 'm'
        far = swap_arms and not apart
        if px == 2:
            shape = {
                (1, 0): 'o',
                (0, 1): 'l', (1, 1): 'l', (2, 1): 'o',
                (0, 2): 'm' if side < 0 else 'd', (1, 2): 'm', (2, 2): 'l', (3, 2): 'o',
                (0, 3): 'd' if far and not top.slope else 'o', (1, 3): 'p' if short else 'd', (2, 3): sleeve if far else 'S', (3, 3): 'S', (4, 3): 'o',
                (0, 4): 'o' if far else 'f', (1, 4): 'o', (2, 4): 'S', (3, 4): 'p', (4, 4): 'o',
                (2, 5): 'o', (3, 5): 'o',
            }
        else:
            shape = {
                (0, 1): 'l', (1, 1): 'o',
                (0, 2): 'm' if side < 0 else 'd', (1, 2): 'l', (2, 2): 'o',
                (0, 3): 'o', (1, 3): sleeve, (2, 3): 'S', (3, 3): 'o',
                (0, 4): 'f', (1, 4): 'o', (2, 4): 'S', (3, 4): 'o',
                (2, 5): 'o',
            }
        if short and top.square and px == 2:
            # A kit's arm is bare from the shoulder's second row, a cuff over it, lit as its
            # hanging arm is; from behind the near arm keeps to the torso, parted by the cloth's line.
            shape |= {
                (0, 2): 'v' if not far else 'd', (1, 2): 'l' if side > 0 or apart else 'a', (2, 2): 'o' if side > 0 and not swap_arms else 'p',
                (0, 3): 'v' if apart else 'o', (1, 3): 'b', (2, 3): 'S' if side > 0 or apart else 'W', (3, 3): 'W' if apart else 'p',
                (0, 4): 'o', (2, 4): 'p' if apart else 'b', (3, 4): 'S',
            }
            if far:
                shape |= {(0, 3): 'o', (1, 2): 'p', (2, 2): 'W', (2, 3): 'p', (3, 3): 'W'}
            if side > 0 and not swap_arms:   # the thin side's shoulder is a pixel narrower
                shape |= {(1, 1): 'o'}
                del shape[1, 0], shape[2, 1]
            if apart:
                shape |= {(2, 2): 'd'}
                put(side, sep, {(0, 1): 'l', (0, 2): 'm', (0, 3): 'm', (0, 4): 'm'})
                put(side, sep + side, shape)
                for r in range(5, last + 1):
                    cells[sep, r], cells[sep + side, r] = 'm', 'o'
                return
        if apart:
            if top.slope:  # under sloped shoulders it stays against the torso, parted by the outline
                shape |= {(0, 2): 'o', (0, 4): 'o'}
            else:
                del shape[0, 4]
            put(side, sep, {(0, 1): 'l', (0, 2): 'm', (0, 3): 'm', (0, 4): 'd'})
        put(side, sep + side * apart, shape)
        for r in range(5, last + 1):
            cells[sep, r] = 'o' if swap_arms or r == last else 'f'

    def arm_up(side: int, sep: int) -> None:
        cloth = (lambda ch: 'S') if short else (lambda ch: ch)
        put(side, sep, {
            (0, 1): 'l', (1, 1): 'd', (2, 1): 'o', (3, 1): 'o',
            (0, 0): 'o', (1, 0): 'm', (2, 0): cloth('m'), (3, 0): cloth('m'), (4, 0): 'o', (5, 0): 'o',
            (1, -1): 'o', (2, -1): 'p' if short else 'm', (3, -1): cloth('l'), (4, -1): 'S', (5, -1): 'S', (6, -1): 'o',
            (2, -2): 'o', (3, -2): cloth('l'), (4, -2): 'S', (5, -2): 'S', (6, -2): 'o',
            (3, -3): 'o', (4, -3): 'o', (5, -3): 'o', (6, -3): 'o',
            (0, 2): 'd', (1, 2): 'o',
        })
        for r in range(3, last + 1):
            cells[sep, r] = 'o'

    def arm_bent(side: int, sep: int) -> None:
        # The upper arm straight out from the shoulder, the fist above its end, beside the chin.
        # Under the arm the torso's edge is in shade for two rows.
        sleeve, cuff = ('S', 'p') if short else ('m', 'd')
        shape = {
            (2, -2): 'o', (3, -2): 'o',
            (1, -1): 'o', (2, -1): 'S', (3, -1): 'S', (4, -1): 'o',
            (1, 0): 'o', (2, 0): 'S', (3, 0): 'p', (4, 0): 'o',
            (0, 1): 'l', (1, 1): sleeve, (2, 1): sleeve, (3, 1): cuff, (4, 1): 'o',
            (0, 2): 'm' if side < 0 else 'd', (1, 2): 'f', (2, 2): 'o', (3, 2): 'o',
            (0, 3): 'f', (1, 3): 'o', (0, 4): 'f',
        }
        if short and top.square:
            # A kit's bare arm: the fist shaded on its outer column, the forearm dropping to
            # the elbow beside the torso (the four football kits, cell for cell).
            shape |= {(3, -1): 'p', (3, 0): 'b', (1, 1): 'p', (2, 1): 'b', (3, 1): 'o', (1, 2): 'S'}
        put(side, sep, shape)
        for r in range(5, last + 1):
            cells[sep, r] = 'o'

    def arm_flung(side: int, sep: int) -> None:
        # Thrown out level with the neck, the forearm hanging from its end; the torso's edge
        # under it is in shade.
        sleeve, cuff = ('S', 'S') if short else ('m', 'd')
        shape = {
            (1, -1): 'o', (2, -1): 'o', (3, -1): 'o',
            (0, 0): 'l', (1, 0): 'l', (2, 0): 'l', (3, 0): sleeve, (4, 0): 'o',
            (0, 1): 'l', (1, 1): 'm', (2, 1): sleeve, (3, 1): sleeve, (4, 1): 'o',
            (0, 2): 'o', (1, 2): 'o', (2, 2): cuff, (3, 2): cuff, (4, 2): 'o',
            (0, 3): 'f', (1, 3): 'o', (2, 3): 'S', (3, 3): 'p', (4, 3): 'o',
            (0, 4): 'f', (2, 4): 'o', (3, 4): 'o',
            (0, 5): 'f',
        }
        if short and top.square:
            # A kit's sleeve is a pixel shorter: the bare arm leaves it on the shoulder's row,
            # in shadow under the cuff's line, lit on its outer column (the four football kits).
            shape |= {(1, 0): 'm', (2, 0): 'S', (3, 0): 'o', (2, 1): 'b', (3, 1): 'S',
                      (0, 2): 'd', (2, 2): 'I', (3, 2): 'S', (2, 3): 'p', (3, 3): 'S'}
            del shape[3, -1], shape[4, 0]
        put(side, sep, shape)
        for r in range(6, last + 1):
            cells[sep, r] = 'o'

    def arm_across(side: int, sep: int) -> None:
        # Bent across the chest: the forearm level under the collar, the fist at its end,
        # under the chin.
        fore, shade = ('S', 'p') if short else ('l', 'm')
        shape = {
            (-5, 1): 'h', (-4, 1): 'S', (-3, 1): 'S', (-2, 1): 'd', (-1, 1): 'd', (0, 1): 'm', (1, 1): 'o',
            (-5, 2): 'o', (-4, 2): 'p', (-3, 2): 'd', (-2, 2): fore, (-1, 2): fore, (0, 2): 'm', (1, 2): 'o',
            (-4, 3): 'o', (-3, 3): shade, (-2, 3): shade, (-1, 3): shade, (0, 3): 'd', (1, 3): 'o',
            (-3, 4): 'o', (-2, 4): 'o', (-1, 4): 'o', (0, 4): 'o',
        }
        if short and top.square:
            # A kit's bare forearm climbs from the elbow at the torso's edge to the fist under
            # the chin, two pixels wide and lit on top, outlined above and below (Pocket Academy
            # 3's four football kits, cell for cell); the sleeve stays on the shoulder.
            shape = {
                (-5, 1): 'o', (-4, 1): 'S', (-3, 1): 'p', (-2, 1): 'o', (-1, 1): 'l', (0, 1): 'm', (1, 1): 'o',
                (-5, 2): 'o', (-4, 2): 'b', (-3, 2): 'S', (-2, 2): 'S', (-1, 2): 'o', (0, 2): 'm', (1, 2): 'o',
                (-4, 3): 'o', (-3, 3): 'b', (-2, 3): 'S', (-1, 3): 'S', (0, 3): 'o', (1, 3): 'o',
                (-3, 4): 'o', (-2, 4): 'b', (-1, 4): 'p', (0, 4): 'o',
                (-2, 5): 'o', (-1, 5): 'o',
            }
        put(side, sep, shape)
        for r in range(5, last + 1):
            cells[sep, r] = 'o'

    def arm_forward(side: int, sep: int) -> None:
        # Straight out from the shoulder, two rows thick: a sleeve of three pixels and the hand.
        # A sitter's desk is at shoulder height (the seat is 8 rows up, the table top 15).
        sleeve = 'S' if short else 'm'
        put(side, sep, {
            (1, 0): 'o', (2, 0): 'o', (3, 0): 'o', (4, 0): 'o',
            (0, 1): 'l', (1, 1): 'l', (2, 1): sleeve, (3, 1): 'S', (4, 1): 'S', (5, 1): 'o',
            (0, 2): 'm' if side < 0 else 'd', (1, 2): sleeve, (2, 2): 'p' if short else 'd', (3, 2): 'S', (4, 2): 'p', (5, 2): 'o',
            (1, 3): 'o', (2, 3): 'o', (3, 3): 'o', (4, 3): 'o',
        })
        for r in range(3, last + 1):
            cells[sep, r] = 'o'

    def arm_over(side: int, sep: int, px: int) -> None:
        # A swinging arm in front of the torso: the sleeve leaves the shoulder as a hanging
        # arm does and the hand lies on the torso's outer columns. From the front the hand
        # line closes it towards the middle and below; from behind an outline lies over it,
        # another parts the sleeve from the back, and the arm's outer edge runs on to the hem.
        sleeve, cuff = ('S', 'p') if short else ('m', 'd')
        shape = {
            (0, 1): 'l', (px, 1): 'o',
            (0, 2): 'm' if side < 0 else 'd', (px, 2): 'o',
            (-1, 3): cuff, (0, 3): sleeve, (px, 3): 'o',
            (-2, 4): 'S', (-1, 4): 'S', (0, 4): 'o',
            (-2, 5): 'S', (-1, 5): 'p', (0, 5): 'o',
            (0, last): 'o',
        }
        if swap_arms:
            shape |= {(-2, 3): 'o', (-1, 2): 'o'}
        else:
            shape |= {(-3, 4): 'h', (-3, 5): 'h', (-2, last): 'h', (-1, last): 'o'}
        if px == 2:
            shape |= {(1, 1): 'l', (1, 2): 'l', (1, 3): 'S' if short else 'l', (0, 4): cuff, (1, 4): 'o', (0, last): 'd', (1, last): 'o'}
            if swap_arms:
                shape |= {(0, 5): cuff, (1, 5): 'o'}
        if short and top.square and px == 2:
            # A kit's forearm crosses the torso bare from a one-row cuff, closed by the outline,
            # in its hanging arm's tones; from the front the skin under the sleeve is in shadow.
            if swap_arms:
                shape |= {(1, 3): 'a', (0, 3): 'S', (-1, 3): 'b', (0, 4): 'p', (-1, 4): 'S', (-2, 4): 'b', (-3, 4): 'o',
                          (0, 5): 'o', (-1, 5): 'p', (-2, 5): 'S', (-3, 5): 'o'}
                del shape[1, 5]
            else:
                shape |= {(-1, 2): 'I', (0, 2): 'a', (-2, 3): 'o', (-1, 3): 'b', (0, 3): 'S', (1, 3): 'a',
                          (-3, 4): 'o', (-2, 4): 'b', (-1, 4): 'W', (0, 4): 'p',
                          (-3, 5): 'o', (-2, 5): 'S', (-1, 5): 'p', (-2, last): 'o', (0, last): 'o'}
                del shape[1, last]
        put(side, sep, shape)

    def arm_hidden(side: int, sep: int) -> None:
        # A swinging arm behind the torso shows as the torso's edge, in shade.
        cells.pop((sep + side, 0), None)
        if swap_arms and top.square:  # from behind, square shoulders show the shoulder's tip
            for r in range(1, last + 1):
                cells[sep, r] = 'm' if r <= 2 else 'o'
            cells[sep + side, 1] = cells[sep + side, 2] = 'o'
        elif swap_arms:  # from behind: on the shoulder rows only, and the hem reaches out under it
            for r in range(1, last):
                cells[sep, r] = 'f' if r <= 3 else 'o'
            cells[sep, last], cells[sep + side, last] = 'd', 'o'
        elif top.square and legs_pose in AIRBORNE:  # off the floor, square shoulders hide it whole
            for r in range(last + 1):
                cells[sep, r] = 'f'
        else:
            for r in range(last + 1):
                cells[sep, r] = 'm' if top.square and r in (1, 2) else 'f'
            if legs_pose in AIRBORNE:     # the arm's upper edge, behind the shoulder
                cells[sep + side, 2] = cells[sep + side, 3] = 'o'
                cells[sep, 0] = 'o'
            else:                         # the shoulder's tip, two rows
                cells[sep + side, 1] = cells[sep + side, 2] = 'o'

    wide = max(arm_b, arm_f)                  # arms held out are drawn alike
    for side, sep, px, arm in ((-1, sep_b, arm_b, back_pose), (1, sep_f, arm_f, front_pose)):
        early = ((px == 1) == (side < 0)) or (swap_arms and px == 1)
        if swap_arms and top.square and side > 0:
            px, early = arm_b, False          # seen from behind, the far arm is as wide as the near one
        if arm in ('fore', 'aft'):
            # Seen from behind, it is the arm swung back that lies over the torso.
            if (arm == 'fore') != swap_arms:
                arm_over(side, sep, px)
            else:
                arm_hidden(side, sep)
        elif arm == 'up':
            arm_up(side, sep)
        elif arm == 'bent':
            arm_bent(side, sep)
        elif arm == 'flung':
            arm_flung(side, sep)
        elif arm == 'across':
            arm_across(side, sep)
        elif arm == 'forward':
            arm_forward(side, sep)
        elif arm == 'palm':
            # Round 9 carry samples: two rows of level forearm, a two-pixel palm,
            # and an elbow below the shoulder. Walking shortens only the hem.
            rows = ('lo', 'dlo', 'oSooo' if short else 'olooo',
                    'oSSSSo' if short else 'ommSSo', 'opppSo' if short else 'oddpSo', 'ooooo', 'o', 'o')
            put(side, sep, {(x, y): ch for y, row in enumerate(rows, 1) for x, ch in enumerate(row)})
        elif arm == 'out':
            arm_out(side, sep, wide, apart=swap_arms and side < 0 and legs_pose != 'stand')
        else:
            arm_down(side, sep, px, early)

    if legs_pose != 'stand':
        # A walking torso is a row shorter: the row above the hem goes.
        # Keep the palm's lower outline and the free hand beside the shortened torso.
        if front_pose == 'palm':
            for (x, r), ch in list(cells.items()):
                if x <= sep_b and r == last - 1:
                    cells[x, r - 1] = ch
        cells = {(x, r - (r == last)): ch for (x, r), ch in cells.items()
                 if r != last - 1 or (front_pose == 'palm' and x > sep_f)}
        last -= 1
    if legs_pose == 'split':
        # Legs flung wide: an outline closes the hem, a pixel past the torso's edge on the
        # side the figure faces and two on the other.
        for x in (sep_b - 2, sep_b - 1, sep_b, sep_f, sep_f + 1):
            cells[x, last] = 'o'
    elif legs_pose == 'leap':
        # Knees up: the hem's corner in front is outline, two pixels wide; behind, the
        # torso's edge runs on in shade.
        cells[sep_f, last] = cells[sep_f - 1, last] = 'o'
        cells[sep_b, last] = 'f'
        cells[sep_b - 1, 3] = 'o'         # under the arm thrown out
    elif legs_pose == 'step' and short and top.square and not swap_arms:
        # A kit's step: the hem's front corner is a pixel in, over the legs held together.
        del cells[sep_f, last]
        cells[sep_f - 1, last] = 'o'
    if 'f' not in top.colors:  # square shoulders: the outline, as Pocket Academy 3's 13 square outfits draw it
        edge = 'v' if top.seams == 'cloth' and not top.square else 'o'
        cells = {point: edge if ch == 'f' else ch for point, ch in cells.items()}
    x0 = min(x for x, _ in cells)
    x1 = max(x for x, _ in cells)
    rise = max(ARM_RISE.get(back_pose, 0), ARM_RISE.get(front_pose, 0))
    rows = tuple(''.join(cells.get((x, r), '.') for x in range(x0, x1 + 1)) for r in range(-rise, last + 1))
    return Part(
        rows=rows, axis=axis - x0, colors={'o': OUTLINE, **FACE, **top.colors}, seated_rows=rise + 6, rise=rise,
        ramps=top.ramps, torso=(t0 - x0, sep_f - (not swap_arms) - x0),
    )


BODIES: dict[str, Part] = reference.BODIES | {name: _assemble_top(top) for name, top in TOPS.items()}

LEGS: dict[str, Part] = reference.LEGS | {
    # A skirt as Pocket Academy 3 draws it on its seven skirt outfits (study/replica.py, the
    # skirt group): two rows of skirt over the top's last two rows, beside the hands; a row of
    # bare knees parted by the red-brown line, as wide as the hips; a row of socks; two rows
    # of shoes, a dark upper over a lit toe. The walking and airborne cells, read on the same
    # seven, put the feet where the trousers' cells do and show the knees under the skirt.
    # Wear it with a top that has `slope` and `hand=2`, as those outfits do.
    'skirt-socks': Part(
        rows=(
            '...ddDdDdd...',
            '..DDdDdDDd...',
            '.oodbpnpSn...',
            '...owWowWo...',
            '..okkkkokko..',
            '..okkKKokKKo.',
            'gooooooooooog',
        ),
        axis=6,
        sole=True,
        shadow='school',
        waist=2,
        gaits={
            'stand back': ((
                '.....ddDdDd..',
                '...odDDdDdDo.',
                '...oSpnpbddd.',
                '...oWwoWwo...',
                '..okkkokkko..',
                '.oKKKkoKKko..',
                'gooooooooooog',
            ), 6),
            'stride': ((
                '.......dDddd......',
                '..ooo.dDdooo......',
                '.obpodoobSSkkk....',
                'okwWbooooWkKKKo...',
                'oKkko...okKoooo...',
                'okKKo....ooooo....',
                '.gooooooooooooog..',
            ), 8),
            'step': ((
                '...oddDdDdo.......',
                '..oDdDdDDdo.......',
                '..odddpSnkk.......',
                '...ooopkKKKk......',
                '...okkoKkkko......',
                '...okoooooo.......',
                '..gooooooooog.....',
            ), 8),
            'leap': ((
                '...oDdDdDdo.......',
                '...odDdDdo........',
                '..opddpSkoo.......',
                '.oKkpnSkKKKo......',
                '.oKkkookkkko......',
                '.okko.okkoo.......',
                '..oo...oo.........',
            ), 8),
            'split': ((
                '...oDdDdDdo.......',
                '.oodDdDdDDdo......',
                'oKpodddDdoSpoo....',
                'oKkpnoooopSKKKo...',
                'okkko....oKkkko...',
                '.okko....okkoo....',
                '.ooo......oo......',
            ), 8),
            'stride back': ((
                '............dDdd..',
                '.......dd..dDdoo..',
                '.....oopdDdDdpddo.',
                '....oKKpbdoookKKo.',
                '....okKkk....okko.',
                '.....okko...okkoo.',
                '...gooooooooooooog',
            ), 8),
            'step back': ((
                '.......odDdDdDdo..',
                '........odDdDdDd..',
                '.........obpddoo..',
                '........oWokKko...',
                '.......okkoKkko...',
                '.......okoKkkko...',
                '......goooooooog..',
            ), 8),
            'sit back': ((
                '...oDDdddDdd..',
                '...oDddDdddo..',
                '..ooSSooooo...',
                '.oSSpno.......',
                'oKKWwo........',
                'ookkko........',
                '..oooo........',
            ), 7),
        },
        colors={
            'o': OUTLINE, 'g': BAND_GREY, 'D': '#3c5c9c', 'd': '#283c70',
            'W': '#f6f2e8', 'w': '#cfc8bc', 'K': '#9a5a34', 'k': '#5a3220', **FACE,
        },
        ramps=('dD', 'Kk', 'wW'),  # the shoes light to dark: lighter at the toe (see shading.py)
    ),
    # Shorts over knee socks, as Pocket Academy 3 draws its two outfits with a hem at the knee
    # (study/replica.py, the coat group: body15, a jacket over shorts, and body28, a lab coat
    # over trousers): the skirt's cells with the knees in cloth, the shorts' hem, a pixel wider
    # at the back, and the socks parted by their dark tone, not the outline. Wear it with a top
    # that has `slope` and `hand=2`, as those outfits do.
    'shorts-socks': Part(
        rows=(
            '...ddDdDdd...',
            '..DDdDdDDd...',
            '.oodDdDddoo..',
            '...owWwwWo...',
            '..okkkkokko..',
            '..okkKKokKKo.',
            'gooooooooooog',
        ),
        axis=6,
        sole=True,
        shadow='school',
        waist=2,
        gaits={
            'stand back': ((
                '.....ddDdDd..',
                '...odDDdDdDo.',
                '...oDDdDddod.',
                '...oWwoWwo...',
                '..okkkokkko..',
                '.oKKKkoKKko..',
                'gooooooooooog',
            ), 6),
            'stride': ((
                '.......dDddd......',
                '..ooo.dDdooo......',
                '.odoodoodDDkkk....',
                'okwWdooooWkKKKo...',
                'oKkko...okKoooo...',
                'okKKo....ooooo....',
                '.gooooooooooooog..',
            ), 8),
            'step': ((
                '...oddDdDdo.......',
                '..oDdDdDDdo.......',
                '..odddDDdkk.......',
                '...odoDkKKKk......',
                '...okkoKkkko......',
                '...okoooooo.......',
                '..gooooooooog.....',
            ), 8),
            'leap': ((
                '...oDdDdDdo.......',
                '...odDdDdo........',
                '..oDddDDkoo.......',
                '.oKkDdDkKKKo......',
                '.oKkkookkkko......',
                '.okko.okkoo.......',
                '..oo...oo.........',
            ), 8),
            'split': ((
                '...oDdDdDdo.......',
                '.oodDdDdDDdo......',
                'oKDodddDdoDDoo....',
                'oKkDdooooDDKKKo...',
                'okkko....oKkkko...',
                '.okko....okkoo....',
                '.ooo......oo......',
            ), 8),
            'stride back': ((
                '............dDdd..',
                '.......dd..dDdoo..',
                '.....ooDdDdDdDddo.',
                '....oKKDddoookKKo.',
                '....okKkk....okko.',
                '.....okko...okkoo.',
                '...gooooooooooooog',
            ), 8),
            'step back': ((
                '.......odDdDdDdo..',
                '........odDdDdDd..',
                '.........odDddoo..',
                '........oWokKko...',
                '.......okkoKkko...',
                '.......okoKkkko...',
                '......goooooooog..',
            ), 8),
            'sit back': ((
                '...oDDdddDdd..',
                '...oDddDdddo..',
                '..ooWwooooo...',
                '.oWWwoo.......',
                'oKKKko........',
                'ookkko........',
                '..oooo........',
            ), 7),
        },
        colors={
            'o': OUTLINE, 'g': BAND_GREY, 'D': '#3a4a78', 'd': '#26304e',
            'W': '#f6f2e8', 'w': '#cfc8bc', 'K': '#5c5258', 'k': '#2e2830',
        },
        ramps=('dD', 'Kk', 'wW'),
    ),
    # Football shorts over bare knees, as Pocket Academy 3 draws its four football kits
    # (study/replica.py, the kits group: body34, body36, body39 and body41), read cell for cell
    # on every beat: two rows of shorts over the top's last two rows, the thighs in the shadow
    # of the shorts ('I'), a row of knees lit in the middle, socks, two rows of shoes. Walking,
    # the shorts part over the striding legs; off the floor the knees are outlined where they
    # bend. Wear it with a top that has short, square sleeves, as those kits do.
    'kit-shorts': Part(
        rows=(
            '.....qQQqQq....',
            '....oqQqoQqo...',
            '....oIIIoIIo...',
            '....oSWSoWSo...',
            '...ocCCcocCco..',
            '...okkKKKokKKo.',
            '..gooooooooooog',
        ),
        axis=8,
        sole=True,
        shadow='sport',
        waist=2,
        gaits={
            'stand back': ((
                '.....QQqQq...',
                '....qQqoQq...',
                '...oIIIoIIo..',
                '...oSWSoWSo..',
                '..ocCCcocCco.',
                '.okkKKKokKKo.',
                'gooooooooooog',
            ), 6),
            'stride': ((
                '..................',
                '......QQQqIo......',
                '.ooIqqooqISoooo...',
                'oKCSSo..oSSCKKo...',
                'okKCo....oCKKo....',
                '.oKKo....oKko.....',
                '.gooooooooooooog..',
            ), 8),
            'step': ((
                '..................',
                '....qQIIq.........',
                '....oISSooo.......',
                '...oKoSSCKKo......',
                '...okKoCKKo.......',
                '....oooKko........',
                '..gooooooooog.....',
            ), 8),
            'leap': ((
                '..................',
                '...qqQQqQq........',
                '..ooIIIqqQo.......',
                '.oCpopSpokKo......',
                '.okCoopCKKko......',
                '.oKko.oKkko.......',
                '..oo..okko........',
            ), 8),
            'split': ((
                '..................',
                '...qqqqoQQ........',
                'okcpIqooQIIpoo....',
                'oKCSSo..opSCKKo...',
                'oKKoo....ocKkko...',
                '.oKKo....okkoo....',
                '..oo......oo......',
            ), 8),
            'stride back': ((
                '..................',
                '........QooqQQ....',
                '......oSIqooqISo..',
                '....ooSSSo..ooCKo.',
                '...oKKCCo....okko.',
                '....okkko...oKko..',
                '...gooooooooooooog',
            ), 8),
            'step back': ((
                '..................',
                '........qQQqqq....',
                '........oqIIooo...',
                '........ooSSCKo...',
                '.......oKkoCkko...',
                '.......okoKkko....',
                '......goooooooog..',
            ), 8),
            'sit back': ((
                '...oSIQQ......',
                '...oSSIqqooo..',
                '...oSbooo.....',
                '..ooSSbo......',
                '.oCCccco......',
                '.okKKkko......',
                '..ookko.......',
                '....oo........',
            ), 7),
        },
        colors={
            'o': OUTLINE, 'g': BAND_GREY, 'q': '#24305e', 'Q': '#34467e',
            'c': '#c8c8cc', 'C': '#f4f4f0', 'k': '#2e2a30', 'K': '#4e4850', **FACE,
        },
        ramps=('qQ', 'cC', 'kK'),
    ),
    'chinos-sneakers': Part(
        rows=(
            '....oqQQoqQo...',
            '....oqQQoqQoo..',
            '...oxXXXXoxXuo.',
            '...oxxXXXoxXXo.',
            '..gooooooooooog',
        ),
        axis=8,
        sole=True,
        shadow='school',
        gaits={
            'stand back': ((
                '...oqQQqQQo..',
                '..ooqQQoqQo..',
                '.oxXXXXoxXXo.',
                '.oxxXXXoxxXo.',
                'gooooooooooog',
            ), 6),
            'stride': ((
                '.oqqqqooQQQqqq....',
                'oxqqqo..oqXXXXo...',
                'oxxxo...oxxoooo...',
                'ouXXo....ooooo....',
                '.gooooooooooooog..',
            ), 8),
            'step': ((
                '....oQQQQQo.......',
                '...oqoQXXXXx......',
                '...oxxoxxxxo......',
                '...oxoooooo.......',
                '..gooooooooog.....',
            ), 8),
            'leap': ((
                '..oqoqqQQqoo......',
                '.oxQQqoqqXXXo.....',
                '.oxqqo.oxXxxo.....',
                '.oxxo..oxxoo......',
                '..oo....oo........',
            ), 8),
            'split': ((
                'oXqqqqqqqqQQoo....',
                'oxqqqooooqqXXXo...',
                'oxxxo....oxxxxo...',
                '.oxxo....oxxoo....',
                '.ooo......oo......',
            ), 8),
            'stride back': ((
                '.....ooQqqooqqqqo.',
                '....oxxqqo..oqxXo.',
                '....oxXxo....oxxo.',
                '.....oxxo...oxxoo.',
                '...gooooooooooooog',
            ), 8),
            'step back': ((
                '.........oqqQo....',
                '........oxoqXXo...',
                '.......oxxoxxxo...',
                '.......oxoxxxxo...',
                '......goooooooog..',
            ), 8),
            'sit back': ((
                '....oo........',
                '...oQQqqqqoo..',
                '..ooQqooo.....',
                '.oXXoqqo......',
                '.oXXXxxo......',
                '..ooxxxo......',
                '....oooo......',
            ), 7),
        },
        colors={
            'o': OUTLINE, 'g': BAND_GREY, 'q': '#7a6a4c', 'Q': '#a8946c',
            # brown leather; cast.SHOES has the other shoes
            'x': '#6e4420', 'X': '#a4692c', 'u': '#c9965a',
        },
        ramps=('qQ', 'xX'),
    ),
    'check-clogs': Part(
        rows=(
            '....oqQqoQqo...',
            '....oQqQoqQoo..',
            '...okKKKKokKKo.',
            '...okkKKKokKKo.',
            '..gooooooooooog',
        ),
        axis=8,
        sole=True,
        shadow='school',
        gaits={
            'stand back': ((
                '...oqQqQqQo..',
                '..ooQqQoQqo..',
                '.okKKKKokKKo.',
                '.okkKKKokkKo.',
                'gooooooooooog',
            ), 6),
            'stride': ((
                '.oqqqqooQQQqqq....',
                'okqqqo..oqKKKKo...',
                'okkko...okkoooo...',
                'oKKKo....ooooo....',
                '.gooooooooooooog..',
            ), 8),
            'step': ((
                '....oQQQQQo.......',
                '...oqoQKKKKk......',
                '...okkokkkko......',
                '...okoooooo.......',
                '..gooooooooog.....',
            ), 8),
            'leap': ((
                '..oqoqqQQqoo......',
                '.okQQqoqqKKKo.....',
                '.okqqo.okKkko.....',
                '.okko..okkoo......',
                '..oo....oo........',
            ), 8),
            'split': ((
                'oKqqqqqqqqQQoo....',
                'okqqqooooqqKKKo...',
                'okkko....okkkko...',
                '.okko....okkoo....',
                '.ooo......oo......',
            ), 8),
            'stride back': ((
                '.....ooQqqooqqqqo.',
                '....okkqqo..oqkKo.',
                '....okKko....okko.',
                '.....okko...okkoo.',
                '...gooooooooooooog',
            ), 8),
            'step back': ((
                '.........oqqQo....',
                '........okoqKKo...',
                '.......okkokkko...',
                '.......okokkkko...',
                '......goooooooog..',
            ), 8),
            'sit back': ((
                '....oo........',
                '...oQQqqqqoo..',
                '..ooQqooo.....',
                '.oKKoqqo......',
                '.oKKKkko......',
                '..ookkko......',
                '....oooo......',
            ), 7),
        },
        colors={'o': OUTLINE, 'g': BAND_GREY, 'q': '#3a4258', 'Q': '#56607c', 'K': '#8a6a4a', 'k': '#5a4030'},
        ramps=('qQ', 'kK'),
    ),
}

def _reworn(part: Part, swaps: dict[str, str], colors: dict[str, str], ramps: tuple[str, ...]) -> Part:
    """
    `part` with some of its roles worn in another material, in every cell it has: the edit Pocket
    Academy 3 itself makes from one outfit to the next (docs/pixel-art-study.md 2.20), as its shorts
    are its skirt's cells with the knees in cloth.
    """
    table = str.maketrans(swaps)
    gaits = {name: (tuple(row.translate(table) for row in rows), axis) for name, (rows, axis) in part.gaits.items()}
    return replace(part, rows=tuple(row.translate(table) for row in part.rows), gaits=gaits,
                   colors=part.colors | colors, ramps=ramps)


LEGS |= {
    'skirt-boots': _reworn(
        LEGS['skirt-socks'], {'w': 'k', 'W': 'K'}, {}, ('dD', 'kK'),
    ),
    'wide-leg': _reworn(
        LEGS['shorts-socks'], {'w': 'd', 'W': 'D'}, {}, ('dD', 'kK'),
    ),
    # The skirt over dark tights: the skirt's cells with the knees and the socks in one cloth.
    'skirt-tights': _reworn(
        LEGS['skirt-socks'], {'b': 'x', 'n': 'x', 'w': 'x', 'p': 'X', 'S': 'X', 'W': 'X'},
        {'x': '#3a4258', 'X': '#56607c'}, ('dD', 'Kk', 'xX'),
    ),
    # Shorts over bare legs: the shorts' cells with the socks in skin.
    'shorts-bare': _reworn(LEGS['shorts-socks'], {'W': 'S', 'w': 'p'}, FACE, ('dD', 'Kk')),
}

# Sample combinations of the original parts; survey.py checks them against the surveyed figures.
ORIGINAL_CHARACTERS: dict[str, dict] = {
    'bob-cardigan': {
        'head': 'bob-clip', 'body': 'cardigan', 'legs': 'skirt-socks', 'facing': 'left',
        'head_colors': HAIR['navy'],
    },
    'side-part-blazer': {'head': 'side-part', 'body': 'blazer', 'legs': 'chinos-sneakers', 'facing': 'right'},
    'cap-hoodie': {'head': 'cap', 'body': 'hoodie', 'legs': 'chinos-sneakers', 'facing': 'right'},
    'ponytail-tee': {
        'head': 'ponytail', 'body': 'striped-tee', 'legs': 'skirt-socks', 'facing': 'right',
        'legs_colors': {'D': '#5a86c8', 'd': '#3c5c9c'},
    },
    'beanie-hoodie': {
        'head': 'beanie', 'body': 'hoodie', 'legs': 'check-clogs', 'facing': 'left',
        'body_colors': {'l': '#a075c4', 'm': '#8a5cb4', 'd': '#4c2c70'},
    },
    'toque-chef': {
        'head': 'toque', 'body': 'chef-coat', 'legs': 'check-clogs', 'facing': 'left',
        'head_colors': HAIR['ink'],
    },
    'tousled-hoodie': {
        'head': 'tousled', 'body': 'hoodie', 'legs': 'chinos-sneakers', 'facing': 'right',
        'body_colors': {'l': '#4fb4a9', 'm': '#2f9e94', 'd': '#1b5f66'},
    },
    'tousled-kit': {
        'head': 'tousled', 'body': 'kit', 'legs': 'kit-shorts', 'facing': 'left',
        'head_colors': HAIR['chestnut'],
    },
}

# The same cast in other builds and poses, to look at and for survey.py to measure.
ORIGINAL_VARIANTS: dict[str, dict] = {
    'bob-slim-wave': ORIGINAL_CHARACTERS['bob-cardigan'] | {'build': 'slim', 'pose': 'wave'},
    'side-part-broad': ORIGINAL_CHARACTERS['side-part-blazer'] | {'build': 'broad'},
    'cap-stride': ORIGINAL_CHARACTERS['cap-hoodie'] | {'pose': 'stride'},
    'side-part-open': ORIGINAL_CHARACTERS['side-part-blazer'] | {'pose': 'open'},
    'ponytail-slim-cheer': ORIGINAL_CHARACTERS['ponytail-tee'] | {'build': 'slim', 'pose': 'cheer'},
    'beanie-broad-step': ORIGINAL_CHARACTERS['beanie-hoodie'] | {'build': 'broad', 'pose': 'step'},
    'toque-broad-wave': ORIGINAL_CHARACTERS['toque-chef'] | {'build': 'broad', 'pose': 'wave'},
}


# ---- Back views ----
# A figure that faces away, to the upper left or the upper right, measured by backview.py on
# 16 figures from 9 games and read cell by cell on the 12 of them that show a mouth. It is a
# three-quarter view from behind, not the front view with the face painted over:
#   - The head keeps its size (12 rows, 12 to 13 px wide) and is hair for four fifths. The face
#     is a strip at the edge the figure faces: the mouth is one pixel, right behind the
#     outline; above it the near eye is a one-pixel column (brown, black, brown), three rows
#     above the mouth as in the front view; the cheek behind it is two to three pixels wide; a
#     dark hairline parts it from a one-pixel ear two rows tall. The far eye and the highlight
#     between the eyes are not seen. The nape tucks in: the head is two pixels narrower on the
#     mouth row than above.
#   - The hair is lit where the front view's is not: in a band four to seven rows above the
#     mouth that runs to the back edge (the lightest third of each figure's hair lies there on
#     half to four fifths of the figures), dark on the crown's first row and from three rows
#     above the mouth down to the nape.
#   - Under the chin a pixel of neck shows on the facing side, then a collar row of cloth.
#   - The body is as wide as the head and centred under it. The arm on the side the figure
#     faces is the near one: two pixels wide, with its seam; the other is one pixel. That is
#     the mirror image of a front view, where the wide arm is on the side away from the face.
#     Both hands show (12 of 16). The back has no shirt front, tie or buttons.
#   - Legs and shoes are drawn like the front view's, mirrored the same way: the wider leg and
#     shoe on the facing side. The lowest shoe row is a pixel longer towards that side.
BACK_FACE = (
    # From five rows above the mouth to the chin row, facing left; column 0 is the face's outline.
    'opS',
    'oeSpo',
    'oESbo',
    'oeSSoS',
    'obSSbS',
    'oMSbbn',
    '.obn',
)


def _span(row: str | list[str]) -> tuple[int, int]:
    filled = [x for x, ch in enumerate(row) if ch != '.']
    return filled[0], filled[-1]


def back_head_axis(face: int, back: int) -> int:
    """
    The axis of a back view's head, facing left: `face` is the column of the face's outline
    on the mouth row, `back` the back edge above the nape. The head is centred over the torso:
    the column midway between the two goes right of the centreline.
    """
    return (face + back) // 2 - 1


def _drop(part: Part) -> int:
    """Rows of a head under its chin row, the row after the mouth's: hair that hangs over the shoulders."""
    mouth = next((y for y, row in enumerate(part.rows) if 'M' in row), None)
    return 0 if mouth is None else len(part.rows) - mouth - 2


def _back_head(part: Part) -> Part:
    """
    The back view of an original head, facing left (to the upper left). The silhouette above
    the cheek is the front view's, so hair tips, a cap's dome or a ponytail carry over; the
    front view's face becomes hair in the head's own tones, BACK_FACE is set into the edge the
    figure faces, and the nape tucks in. The part's axis is the column of the head's centre.
    """
    rows, _ = _oriented(part, 'left')
    width = len(rows[0])
    mouth = next(y for y, row in enumerate(rows) if 'M' in row)
    face = _span(rows[mouth])[0]  # the column of the face's outline
    if part.past_face:
        # A tail that hangs past the face lies before the outline on this row: the outline is the
        # first one with skin behind it.
        skin = set(SKIN) | set(FACE)
        face = next(x for x in range(width - 1) if rows[mouth][x] == 'o' and rows[mouth][x + 1] in skin)
    hair = [ch for ch in 'HhLR' if ch in part.colors]
    base = hair[0] if hair else next(ch for ch in part.colors if ch != 'o' and ch not in FACE)
    if part.shaved:
        base = part.scalp[0]
    strand = hair[1] if len(hair) > 1 else base
    face_roles = set(SKIN) | set(FACE) | set(part.face_only)
    hangs = _drop(part)
    out = []
    for y, row in enumerate(rows[:mouth + 2]):
        cells = list(row)
        lo, hi = _span(cells)
        for x in range(lo + 1, hi):
            # Lines inside the face rows go too, but not an underside (of a ponytail, a brim).
            line = cells[x] == 'o' and y >= mouth - 5 and y + 1 < len(rows) and rows[y + 1][x] != '.'
            if cells[x] in face_roles or line:
                cells[x] = base
        out.append(cells)
    # Light: the measured backs are lit in a band four to seven rows above the mouth that
    # reaches the back edge, a crown that is dark on its first row and at the fringe end, and
    # a nape that is dark from three rows above the mouth down. Hats keep their own light.
    if len(hair) > 2 and not part.hat:
        light, bright = hair[2], hair[-1]
        for y in range(1, mouth - 2):
            lo, hi = _span(out[y])
            up = mouth - y
            for x in range(lo + 1, hi):
                if out[y][x] not in hair:
                    continue
                k = hi - x  # columns in from the back edge
                if up == 4:
                    tone = strand if k <= 3 or k % 3 == 0 else base
                elif up in (5, 6):
                    tone = (light if (k + up) % 4 else strand) if k <= 6 else (strand if (k + up) % 2 else base)
                elif up == 7:
                    tone = (bright if k == 5 else light) if 2 <= k <= 7 and k != 4 else strand
                elif up == 8:
                    tone = light if k in (5, 6) else strand if k % 2 else base
                else:
                    tone = strand if k in (3, 4, 6) else base
                out[y][x] = tone
    # The nape: one pixel in on the two rows above the mouth, two on the mouth row, three on the chin row.
    # Hair that hangs under the chin covers the nape: it does not tuck in.
    back = min(_span(out[y])[1] for y in range(mouth - 5, mouth - 2))
    for y, tuck in ((mouth - 2, 1), (mouth - 1, 1), (mouth, 2), (mouth + 1, 3)):
        if not hangs and _span(out[y])[1] >= back - tuck:
            out[y][back - tuck] = 'o'
            out[y][back - tuck + 1:] = '.' * (width - 1 - back + tuck)
    # The underside of the fringe, over the cheek.
    for x in range(face + 1):
        if out[mouth - 6][x] != '.':
            out[mouth - 6][x] = 'o'
    for n, roles in enumerate(BACK_FACE):
        row = out[mouth - 5 + n]
        if not part.past_face:
            row[:face] = '.' * face
        for x, role in enumerate(roles, face):
            # The chin row's empty first cell stays what it is where something hangs past the face.
            if role != '.' or face == 0 or row[face - 1] == '.':
                row[x] = role
    chin = out[mouth + 1]
    if not hangs:
        for x in range(face + 4, _span(chin)[1] + 1):
            chin[x] = 'o'
    # The rows under the chin, behind the face only: a lock that hangs in front of the cheek is not seen.
    # What hangs past the face (Part.past_face) is seen on these rows too.
    for row in rows[mouth + 2:]:
        hidden = range(0 if not part.past_face else face, face + 4)
        cells = ['.' if x in hidden else base if ch in face_roles else ch for x, ch in enumerate(row)]
        out.append(cells)
    return replace(part, rows=tuple(''.join(r) for r in out), axis=back_head_axis(face, back), facing='left')


def _back_top(top: Top, build: str = 'regular', pose: str = 'stand') -> Part:
    """
    The back of an original top, facing left: the panel loses its shirt front and details and
    becomes cloth, drawn cell by cell as Pocket Academy 3 draws its backs (close to the band
    its 13 coloured backs use most in each cell; docs/pixel-art-study.md, 2.13): the two columns
    on the side the figure faces are lit from the shoulders to the waist, the middle column is a
    fold in half shade, the far columns are lit under the collar and go to mid tone and half
    shade, and the hem is dark. The neck row becomes the collar, dark under the hair. Like the
    front, the torso gets no slope (shading.py). The wide arm is on the left, the side the
    figure faces, and takes the pose's front arm. The part's axis is the column left of the
    torso's centre.
    """
    plain = replace(top, panel=(
        ('lm', 'ala', 'mm'),
        ('il', 'mmm', 'mm'),
        ('il', 'amm', 'ma'),
        ('ll', 'amm', 'mm'),
        ('ll', 'ama', 'ma'),
        ('mm', 'aaa', 'aa'),
        ('da', 'dvd', 'dd'),
    ))
    part = _assemble_top(plain, build, pose, swap_arms=True)
    standing = _assemble_top(plain, build, swap_arms=True)
    shift = part.axis - standing.axis  # columns a raised or reaching arm adds on the left
    lo, hi = _span(part.rows[part.rise])
    neck = part.rows[part.rise]
    if top.slope:
        # Under sloped shoulders the collar is a pixel narrower at each end over a hanging arm
        # (as written, the pose's front arm is on the left).
        back_arm, front_arm, _ = POSES[pose]
        if front_arm == 'down':
            neck, lo = neck[:lo] + '.' + neck[lo + 1:], lo + 1
        if back_arm == 'down':
            neck, hi = neck[:hi] + '.' + neck[hi + 1:], hi - 1
    collar = neck[:lo] + 'o' + 'd' * (hi - lo - 2) + 'a' + 'o' + neck[hi + 1:]
    rows = part.rows[:part.rise] + (collar,) + part.rows[part.rise + 1:]
    # The axis is the column left of the torso's middle. As written, the wide arm and its
    # seam lie left of the torso, which is a column narrower than the front view's.
    arm, n_back, n_front, _ = BUILDS[build]
    centre = arm + 2 + (n_back + 3 + max(n_front - 1, 0) - 1) // 2 - 1 + shift
    return replace(part, rows=rows, axis=centre, facing='left')


# Pocket Academy 3 draws a figure at a desk in one body cell, seen from behind (sit_l), read
# cell by cell on the 26 outfits of study/replica.py's groups (docs/pixel-art-study.md, 2.12):
# - the head where a standing figure's is, and the torso where a standing one's is, as wide
#   as it with its far arm: that arm reaches forward behind the torso, so the far seam and arm
#   are cloth, and the back is closed a pixel further out, by the cloth's dark tone on the three
#   rows under the collar (the outline on a square top) and the outline below;
# - the near arm on the desk: the shoulder a pixel in, the forearm two rows thick on the
#   third and fourth rows under the collar, reaching five pixels out from the seam: sleeve,
#   cuff and `Top.hand` pixels of hand, closed by the outline. A short sleeve leaves the arm
#   bare from the shoulder. Over the forearm the seam is the cloth's line, beside it the outline;
# - the collar is the outline from the near shoulder to the middle of the neck, dark beyond;
# - the torso is a row shorter than standing, its last row in half shade and its back corner a
#   pixel in. Its cells (SIT_PANEL) take the tone those outfits draw most in each cell: lit on
#   the side the figure faces, a fold in half shade in the middle, mid tone at the back;
# - the legs (Part.gaits 'sit back') hang from the torso's last row (SIT_HEM). Nothing lies on
#   the floor under them.
SIT_PANEL = (
    # (the columns beside the near seam, the centre, the front column of a broad build, the far seam and arm)
    ('ml', 'lma', 'm', 'ma'),
    ('ll', 'llm', 'm', 'mm'),
    ('ll', 'llm', 'm', 'mm'),
    ('am', 'lma', 'm', 'mm'),
    ('dm', 'mma', 'm', 'ma'),
    ('da', 'aaa', 'a', 'ao'),
)
SIT_HEM = -7  # the row of the seated torso's last row


def _sit_top(top: Top, build: str = 'regular') -> Part:
    """The top of a figure at a desk seen from behind (see SIT_PANEL), facing left, with _back_top's axis."""
    arm, n_back, n_front, _ = BUILDS[build]
    n_front = max(n_front - 1, 0)             # seen from behind the torso is a column narrower
    sep = arm + 1                             # the near seam
    t0 = sep + 1                              # the torso's first column
    sep_f = t0 + n_back + 3 + n_front         # the far seam
    axis = arm + 2 + (n_back + 3 + n_front - 1) // 2 - 1
    short = top.sleeves == 'short'
    cells: dict[tuple[int, int], str] = {}
    for x in range(sep, sep_f + 2):           # the collar
        cells[x, 0] = 'o' if x <= axis + 1 or x == sep_f + 1 else 'd'
    for r, (near, centre, front, far) in enumerate(SIT_PANEL, start=1):
        for k, ch in enumerate(near[2 - n_back:] + centre + front[1 - n_front:] + far):
            cells[t0 + k, r] = ch
    for r in range(1, 6):                     # the back
        cells[sep_f + 2, r] = 'd' if r <= 3 and not top.square else 'o'
    # The near arm, from the seam outwards (`sep - k`).
    cells[sep, 1] = 'o' if short and top.square else 'l'
    cells[sep - 1, 1] = 'o'
    cells[sep, 2] = 'l'
    for k in range(1, 5):
        cells[sep - k, 2] = 'l' if k == 1 and not short else 'o'
    for r in (3, 4):
        cells[sep - 5, r] = 'o'
        if short:
            for k in range(5):
                cells[sep - k, r] = ('SSWWW' if r == 3 else 'SSSSS')[k]
            continue
        hand = ('Sp' if r == 3 else 'pb')[:top.hand]
        for k, ch in enumerate(hand):
            cells[sep - 4 + k, r] = ch
        cells[sep - 4 + top.hand, r] = 'a'   # the cuff
        for k in range(1, 4 - top.hand):
            cells[sep - k, r] = 'l' if r == 3 else 'm'
        cells[sep, r] = 'a' if r == 3 else 'o'
    seam = 'o' if top.seams == 'outline' else 'v'
    if short:
        cells[t0, 3], cells[t0, 4] = seam, 'o'
    else:
        cells[t0, 2] = cells[t0, 3] = seam
    for k in range(5):
        cells[sep - k, 5] = 'o'
    cells[sep, 6] = cells[sep - 1, 6] = 'o'   # over the lap
    x0, x1 = min(x for x, _ in cells), max(x for x, _ in cells)
    rows = tuple(''.join(cells.get((x, r), '.') for x in range(x0, x1 + 1)) for r in range(len(SIT_PANEL) + 1))
    return Part(
        rows=rows, axis=axis - x0, colors={'o': OUTLINE, **FACE, **top.colors}, facing='left',
        ramps=top.ramps, torso=(t0 - x0, sep_f + 2 - x0),
    )


def _back_legs(part: Part) -> Part:
    """
    Standing legs with a sole seen from behind, facing left. They are drawn like the front
    view's, mirrored the same way as the arms: the wider leg and shoe are on the side the
    figure faces, and so is the pixel of outline over the toe.
    """
    if 'stand back' not in part.gaits:
        raise ValueError('these legs have no back view')
    rows, axis = part.gaits['stand back']
    return replace(part, rows=rows, axis=axis, facing='left')


def _oriented(part: Part, facing: str) -> tuple[tuple[str, ...], int]:
    """Rows and axis of `part` turned to `facing`."""
    if part.facing == facing:
        return part.rows, part.axis
    width = len(part.rows[0])
    return tuple(row[::-1] for row in part.rows), width - 2 - part.axis


def _cell(part: Part, colors: dict[str, str], bottom: int = -1) -> Cell:
    """`part` in `colors` as a cell that faces right, its last row on row `bottom`."""
    flat = range(part.torso[0], part.torso[1] + 1) if part.torso else range(0)
    rows, colors = shade(part.rows, part.ramps, colors, flat)
    cell = Cell.of(rows, part.axis, colors, bottom)
    return cell.mirrored() if part.facing == 'left' else cell


def _middle(cell: Cell, row: int) -> int:
    """The middle column of a cell's row; of an even number of pixels, the right one of the two."""
    xs = [x for (x, y) in cell.pixels if y == row]
    return (min(xs) + max(xs) + 1) // 2


def _palette(part: Part, overrides: dict[str, str] | None, skin: dict[str, str] | None, outline: str | None) -> dict[str, str]:
    colors = SKIN | (skin or {}) | part.colors | (overrides or {})
    if outline:
        colors['o'] = outline
    colors.setdefault('h', colors.get('n', colors['o']))  # the hand line (see Top)
    colors.setdefault('f', colors['o'])
    if 'd' in colors:
        colors.setdefault('v', '#%02x%02x%02x' % tuple(round(v * LINE) for v in parse_color(colors['d'])[:3]))
        if 'm' in colors:  # the half shade, the tone shading.py puts between d and m
            colors.setdefault('a', _mix(colors['d'], colors['m'], 0.5))
    if 'l' in colors and 'm' in colors:  # the sheen, the tone shading.py puts half a step above l
        colors.setdefault('i', _mix(colors['l'], colors['m'], -0.5))
    return colors


@dataclass(frozen=True)
class Head:
    """
    A head of HEADS. `colors` override its colour roles (a hair ramp of HAIR, say), `skin`
    overrides SKIN and `outline` its outline colour. Only an original head has a back cell.
    The outline where it closes hair or a hat takes a shade of that material (shading.rim_lines),
    unless `outline` is given.
    """
    name: str
    colors: dict[str, str] | None = None
    skin: dict[str, str] | None = None
    outline: str | None = None

    def cell(self, view: str = 'front') -> Cell:
        part = HEADS[self.name]
        if view == 'back':
            if 'p' not in part.colors:
                raise ValueError(f'{self.name!r} is a measured head and has no back view')
            part = _back_head(part)
        colors = _palette(part, self.colors, self.skin, self.outline)
        if part.ramps and not self.outline:
            rows, colors = rim_lines(part.rows, part.ramps, colors, set(SKIN) | set(FACE) | set(part.scalp))
            part = replace(part, rows=rows)
        return _cell(part, colors, bottom=-1 + _drop(part))


@dataclass(frozen=True)
class Outfit:
    """
    A top of BODIES and legs of LEGS in a build of BUILDS, with the same colour options as
    Head. A pose of POSES, a build other than 'regular' and the back view need an original
    top (TOPS) and, to walk, legs with stride rows.

    The cells:
      standing      the top over the legs, the band under the feet; anchors 'neck' and 'ankle'.
                    The origin is the middle of the band of the standing pose.
      seated, front what shows above a desk: the upper rows of the top, without legs. The
                    origin is under the mouth.
      seated, back  Pocket Academy 3's figure at a desk (see SIT_PANEL): the near arm on the
                    desk, the legs hanging (legs with 'sit back' rows), nothing on the floor.
                    The desk is beyond the figure. Its pose is 'stand'; there are no others.
                    The origin is a standing figure's: the head is where it would be standing,
                    and the lowest row, -1, closes the shoes.
    """
    top: str
    legs: str
    build: str = 'regular'
    top_colors: dict[str, str] | None = None
    legs_colors: dict[str, str] | None = None
    skin: dict[str, str] | None = None
    outline: str | None = None

    def cell(self, pose: str = 'stand', view: str = 'front', seated: bool = False) -> Cell:
        upper, lower = self.layers(pose, view, seated)
        return Cell(upper.pixels | lower.pixels, lower.band, upper.anchors | lower.anchors)

    def layers(self, pose: str = 'stand', view: str = 'front', seated: bool = False) -> tuple[Cell, Cell]:
        """
        The cell as its two layers, the top and then the legs, which are drawn over it: the legs
        carry the band and the anchors. A figure seen from the front at a desk has no legs.
        """
        if self.build not in BUILDS or pose not in POSES:
            raise ValueError(f'unknown build {self.build!r} or pose {pose!r}')
        if view not in ('front', 'back'):
            raise ValueError(f'view must be "front" or "back", got {view!r}')
        top, legs = BODIES[self.top], LEGS[self.legs]
        if (self.build, pose, view) != ('regular', 'stand', 'front'):
            if self.top not in TOPS:
                raise ValueError(f'{self.top!r} is a measured body and has no other builds, poses or views')
            if view == 'back' and seated:
                if pose != 'stand':
                    raise ValueError(f'a figure at a desk seen from behind has one pose, not {pose!r}')
                top = _sit_top(TOPS[self.top], self.build)
            elif view == 'back':
                top = _back_top(TOPS[self.top], self.build, pose)
            else:
                top = _assemble_top(TOPS[self.top], self.build, pose)
        top_colors = _palette(top, self.top_colors, self.skin, self.outline)

        if seated and view == 'front':
            shown = replace(top, rows=top.rows[:top.seated_rows])
            return Cell(_cell(shown, top_colors).pixels, anchors={'neck': (0, top.rise - len(shown.rows))}), Cell({})

        legs_colors = _palette(legs, self.legs_colors, self.skin, self.outline)
        floor: dict[tuple[int, int], tuple[int, int, int, int]] = {}  # what an airborne cell leaves on the floor
        # The band's first row is row -1: the last row of legs with a sole, else the row under the shoes.
        bottom = -1 if legs.sole else -2
        lower = stance = _cell(_back_legs(legs) if view == 'back' else legs, legs_colors, bottom)
        if seated:
            if 'sit back' not in legs.gaits:
                raise ValueError(f'{self.legs!r} has no sit back rows')
            rows, axis = legs.gaits['sit back']
            hem = SIT_HEM
            lower = _cell(replace(legs, rows=rows, axis=axis, facing='left'), legs_colors, hem + len(rows) - 1)
        else:
            hem = bottom - len(legs.rows) + legs.waist
            gait, behind, lift = POSES[pose][2], ' back' if view == 'back' else '', 0
            if gait != 'stand':
                if gait in AIRBORNE and view == 'back':
                    raise ValueError(f'{pose!r} is drawn from the front only')
                if gait + behind not in legs.gaits:
                    raise ValueError(f'{self.legs!r} has no {gait}{behind} rows')
                lift = AIR if gait in AIRBORNE else 0

                def walking(name: str, rise: int = 0) -> Cell:
                    rows, axis = legs.gaits[name + behind]
                    turned = replace(legs, rows=rows, axis=axis, facing='left' if behind else legs.facing)
                    return _cell(turned, legs_colors, bottom - rise)

                # All of these cells are set so that the step's feet stand where the standing
                # feet do. An airborne cell's last row closes its feet, AIR rows above the
                # band's first row, which stays on the floor.
                across = _middle(stance, bottom) - _middle(walking('step'), bottom)
                lower = walking(gait, lift).moved(across, 0)
                hem = bottom - lift - len(legs.gaits[gait + behind][0]) + legs.waist
                if lift:
                    floor = {point: colour for point, colour in stance.pixels.items() if point[1] >= bottom}
        upper = _cell(top, top_colors, hem)
        anchors = {'neck': (0, hem - len(top.rows) + 1 + top.rise)}
        band: dict[tuple[int, int], tuple[int, int, int, int]] = {}
        if not seated:
            anchors['ankle'] = (0, -4)  # above two rows of shoes and the band's first row
            # The band's ends: under the standing feet for the shadow, under the feet of the pose otherwise.
            feet = [x for (x, y) in (stance.pixels if legs.shadow else lower.pixels | floor) if y == bottom]
            x0, x1 = min(feet), max(feet)
            if legs.shadow:
                # The shoes stand on the shadow, not on a sole row; a figure off the floor leaves only the shadow there.
                lower, floor = Cell({point: colour for point, colour in lower.pixels.items() if point[1] != bottom}), {}
                standing, airborne, ends = SHADOWS[legs.shadow]
                (a0, a1), (b0, b1) = ends.get(gait + behind, ((0, 0), (0, 0)))
                grey = (*(airborne if lift else standing), 255)
                band = {(x, -1): grey for x in range(x0 + a0, x1 + a1 + 1)} | {(x, 0): grey for x in range(x0 + 1 + b0, x1 + b1)}
            elif legs.sole:
                band = {(x, 0): (*BAND[1], 255) for x in range(x0 + 1, x1)}
            else:
                band = {(x, -1): (*BAND[0], 255) for x in range(x0 - 1, x1 + 2)} | {(x, 0): (*BAND[1], 255) for x in range(x0, x1 + 1)}
        # The origin is the middle of the band the figure stands on, whatever its pose (seated: would stand on).
        across = -_middle(stance, bottom)
        return Cell(upper.pixels).moved(across, 0), Cell(lower.pixels | floor, band, anchors).moved(across, 0)
