"""
The parts of the site's figure maker, each as a sheet of its own.

The maker lets a visitor put a figure together: a head of hair and its colour, a top, legs, shoes,
and perhaps glasses, a hat and something in the hand. The page stacks the sheets of what was
chosen, so every sheet has one layout and a part's sheet does not depend on the other parts:

  rows     one for each of ACTS, in order
  columns  one for each beat of the act, COLUMNS of them
  cells    of one size, the figure's origin on the same pixel of each; the figure faces right

and the layers lie in ORDER, later ones over earlier ones. That the parts can be drawn apart is a
property of parts.py that `check` verifies: a top is the same cells whatever the legs, and the
head rests on the same neck whatever the top.

Three things are drawn only here, over a head that parts.py draws bare:

  glasses  on the three rows of the eyes
  hats     over the crown. The head's own rows above the fringe row are not drawn under a hat;
           the page clears them (MANIFEST's `hatLine`), since they move with the head.
  items    in the hand of the arm held out (parts.POSES 'hold'), following the hand

Everything here is drawn for the site: no cell and no colour is taken from a game's sprite.
reference.py's transcribed parts are not offered, and the hair and cloth families that parts.py
and cast.py took from Pocket Academy 3's sprites are not used.

    python3 -m kairopixel.maker            write the sheets and MANIFEST
    python3 -m kairopixel.maker --sheet F  also draw every option on one figure to F, to look at
"""

from __future__ import annotations
import argparse
import json
import shutil
from dataclasses import dataclass
from pathlib import Path

from .engine import parse_color
from .figure import CLIPS, Cell, Tick
from .parts import FACE, HAIR, HEADS, LEGS, OUTLINE, SKIN, Head, Outfit, Part, _cell
from .shading import rim_lines

REPO_ROOT = Path(__file__).resolve().parents[3]
OUT = REPO_ROOT / 'apps/web/public/pixel/maker'
MANIFEST = REPO_ROOT / 'apps/web/src/lib/figure-parts.json'

Pixels = dict[tuple[int, int], tuple[int, int, int, int]]

# What a figure does, the beats of it and how long the page holds each, in milliseconds.
#   idle   breathes, looking back on the fourth breath
#   pace   walks; the page moves it along and turns it round
#   hold   idle with something in the hand
#   carry  pace with something in the hand
_STILL, _BREATH = Tick(), Tick(breathe=True)
_HOLD, _HOLD_BREATH = Tick('hold'), Tick('hold', breathe=True)
ACTS: dict[str, tuple[tuple[Tick, ...], int]] = {
    'idle': ((_STILL, _BREATH) * 3 + (Tick(glance=True), Tick(glance=True, breathe=True)), 600),
    'pace': (CLIPS['walk'], 200),
    'hold': ((_HOLD, _HOLD_BREATH) * 3 + (Tick('hold', glance=True), Tick('hold', glance=True, breathe=True)), 600),
    'carry': ((_HOLD, Tick('hold-stride'), _HOLD, Tick('hold-step')), 200),
}
COLUMNS = max(len(ticks) for ticks, _ in ACTS.values())
ORDER = ('top', 'legs', 'shoes', 'head', 'glasses', 'hat', 'item')

# ---- colours ----
# Hair, dark to light (parts.HAIR's roles). The dark and the strand tone are kept close, so the
# hair reads as one mass with a lit patch (see parts.HAIR).
HAIRS: dict[str, tuple[str, dict[str, str]]] = {
    'chestnut': ('栗色', HAIR['chestnut']),
    'ink': ('黑色', HAIR['ink']),
    'honey': ('金色', {'H': '#8c651c', 'h': '#ab8424', 'L': '#dcb93e', 'R': '#f3dc6a'}),
    'ginger': ('橘色', {'H': '#7c3516', 'h': '#9c4a1e', 'L': '#cc7434', 'R': '#eca660'}),
    'grey': ('灰色', {'H': '#57534f', 'h': '#6c6863', 'L': '#918c85', 'R': '#b6b0a8'}),
    'navy': ('蓝色', {'H': '#2c2f5e', 'h': '#3d4682', 'L': '#6584b8', 'R': '#9cc0dc'}),
    'pink': ('粉色', {'H': '#8c3a58', 'h': '#ad4e70', 'L': '#da7a98', 'R': '#f5b0c0'}),
    'plum': ('紫色', {'H': '#48356e', 'h': '#60488e', 'L': '#9072c2', 'R': '#bea4e4'}),
    'mint': ('薄荷', {'H': '#215159', 'h': '#317972', 'L': '#69b99c', 'R': '#afe8bb'}),
    'wine': ('酒红', {'H': '#541d35', 'h': '#86304a', 'L': '#bb505f', 'R': '#f18274'}),
    'silver': ('银白', {'H': '#686885', 'h': '#aaaac1', 'L': '#dadcec', 'R': '#fffff6'}),
    'moss': ('苔绿', {'H': '#36432c', 'h': '#566c38', 'L': '#8ca954', 'R': '#cfdd82'}),
}
# Cloth, light, mid and dark (parts.Top's roles): the house colours of generate.py and cast.py.
CLOTHS: dict[str, tuple[str, dict[str, str]]] = {
    'sage': ('草绿', {'l': '#5bb379', 'm': '#3d9e60', 'd': '#247040'}),
    'slate': ('石板蓝', {'l': '#616c8b', 'm': '#4f5a78', 'd': '#343c55'}),
    'amber': ('琥珀', {'l': '#ffd070', 'm': '#f2a52e', 'd': '#b86a12'}),
    'blue': ('蓝色', {'l': '#6488d2', 'm': '#4a72c4', 'd': '#28448c'}),
    'red': ('红色', {'l': '#e0564f', 'm': '#d43c3c', 'd': '#8c2030'}),
    'violet': ('紫色', {'l': '#a075c4', 'm': '#8a5cb4', 'd': '#4c2c70'}),
    'teal': ('青色', {'l': '#4fb4a9', 'm': '#2f9e94', 'd': '#1b5f66'}),
    'peach': ('桃粉', {'l': '#ffb7b1', 'm': '#eb8292', 'd': '#a34367'}),
    'cream': ('米白', {'l': '#fff9de', 'm': '#e8d9b6', 'd': '#a98c71'}),
    'coffee': ('咖棕', {'l': '#c4855c', 'm': '#99604a', 'd': '#623646'}),
    'charcoal': ('炭黑', {'l': '#545062', 'm': '#363344', 'd': '#211e2c'}),
    'sky': ('天蓝', {'l': '#a3e4f5', 'm': '#6bb8dc', 'd': '#396a9d'}),
}
# Shoes: dark, light and the toe.
SHOES: dict[str, tuple[str, tuple[str, str, str]]] = {
    'brown': ('棕色', ('#6e4420', '#a4692c', '#c9965a')),
    'white': ('白色', ('#c4c8d4', '#f4f4f0', '#ffffff')),
    'grey': ('灰色', ('#8a8c92', '#b6b8bc', '#d6d8da')),
    'black': ('黑色', ('#27252b', '#45434d', '#6b6975')),
    'red': ('红色', ('#8a3028', '#d05a48', '#eed8c8')),
    'marine': ('海蓝', ('#263d62', '#4176ad', '#a9d9ef')),
    'wheat': ('麦黄', ('#92512a', '#e7a749', '#fff2b0')),
    'jade': ('翡翠', ('#155358', '#319b82', '#a1f3d2')),
    'lilac': ('丁香', ('#59396c', '#a583d2', '#dec4f8')),
    'rose': ('玫红', ('#8a3056', '#ec7397', '#ffccda')),
}

# ---- what is offered ----
# Head.cell aligns the chin, including on styles that fall below the neck.
HEAD_STYLES = {
    'tousled': '乱发', 'side-part': '偏分', 'crop': '短发', 'bob-clip': '波波头', 'ponytail': '马尾', 'bowl': '蘑菇头',
    'curtains': '中分', 'blunt-bob': '齐刘海', 'side-tail': '侧马尾', 'fluffy': '蓬松', 'pixie': '超短发', 'low-bun': '低丸子',
    'long-straight': '长直发', 'twin-tails': '双马尾', 'top-bun': '丸子头', 'braid': '麻花辫',
    'curly': '卷发', 'spiky': '刺猬头', 'pompadour': '飞机头', 'double-buns': '双丸子',
    'wavy': '大波浪', 'afro': '爆炸头', 'beard': '络腮胡', 'cowlick': '呆毛',
    'windswept': '风吹发', 'slick-back': '大背头', 'low-tails': '低双尾', 'flip': '外翘',
    'high-tail': '高马尾', 'twin-braids': '双麻花', 'beehive': '高盘发', 'sprout': '小揪揪',
    'mullet': '鲻鱼头', 'flat-top': '平头', 'lob': '锁骨发', 'half-up': '半扎发',
    'air-bangs': '空气刘海', 'side-braid': '侧编发', 'short-perm': '短烫发', 'long-part': '长中分',
}
# Tops of parts.TOPS: its label, and whether its cloth takes the colours of CLOTHS.
TOP_STYLES = {
    'hoodie': ('连帽衫', True), 'sweater': ('毛衣', True), 'cardigan': ('开衫', True), 'blazer': ('西装', True),
    'striped-tee': ('条纹衫', True), 'tracksuit': ('运动服', True), 'lab-coat': ('白大褂', False),
    'chef-coat': ('厨师服', False), 'sailor': ('水手服', False),
    'apron': ('围裙', True), 'scarf': ('围巾外套', True), 'vest': ('马甲', True),
    'diner': ('领结制服', True), 'workwear': ('反光工装', True), 'wrap': ('交领衫', True),
    'jacket': ('棒球夹克', True), 'knit': ('菱格毛衣', True), 'duck': ('小鸭 T 恤', True),
    'post': ('邮差服', True), 'raincoat': ('雨衣', True), 'panda': ('熊猫 T 恤', True), 'racing': ('赛车服', True),
}


@dataclass(frozen=True)
class Legs:
    part: str                               # of parts.LEGS
    label: str
    cloth: tuple[str, str]                  # the cloth's dark and light role
    shoe: tuple[str, ...]                   # the shoes' dark and light role, and the toe's if it has one
    colours: dict[str, tuple[str, tuple[str, str]]]   # name -> label, the cloth dark and light


LEG_STYLES = {
    'checked': Legs('check-clogs', '格纹裤', ('q', 'Q'), ('k', 'K'), {
        'navy': ('藏青', ('#29344e', '#637da0')), 'cocoa': ('可可', ('#6b3c36', '#c38054')),
        'pine': ('松绿', ('#193e40', '#539581')),
    }),
    'trousers': Legs('chinos-sneakers', '长裤', ('q', 'Q'), ('x', 'X', 'u'), {
        'khaki': ('卡其', ('#7a6a4c', '#a8946c')), 'navy': ('藏青', ('#27304a', '#3d4a6e')),
        'charcoal': ('炭灰', ('#35343b', '#4f4e59')), 'olive': ('橄榄', ('#4a5236', '#6a7450')),
    }),
    'shorts': Legs('shorts-socks', '短裤', ('d', 'D'), ('k', 'K'), {
        'navy': ('藏青', ('#26304e', '#3a4a78')), 'khaki': ('卡其', ('#7a6a4c', '#a8946c')),
        'sage': ('草绿', ('#247040', '#3d9e60')),
    }),
    'skirt': Legs('skirt-socks', '短裙', ('d', 'D'), ('k', 'K'), {
        'blue': ('蓝色', ('#283c70', '#3c5c9c')), 'slate': ('石板蓝', ('#4f5a78', '#616c8b')),
        'sage': ('草绿', ('#3d9e60', '#5bb379')), 'amber': ('琥珀', ('#b86a12', '#f2a52e')),
    }),
    'tights': Legs('skirt-tights', '裙配连裤袜', ('d', 'D'), ('k', 'K'), {
        'rose': ('莓红', ('#873450', '#cd5971')), 'teal': ('青色', ('#215265', '#3c9398')),
        'cream': ('奶油', ('#ba8659', '#ffe4a3')),
    }),
    'boots': Legs('skirt-boots', '裙配短靴', ('d', 'D'), ('k', 'K'), {
        'plum': ('梅紫', ('#54294f', '#995985')), 'navy': ('藏青', ('#253453', '#456795')),
        'red': ('砖红', ('#98302d', '#e3643e')), 'ivory': ('象牙白', ('#b09d8c', '#fff3db')),
    }),
    'wide': Legs('wide-leg', '阔腿裤', ('d', 'D'), ('k', 'K'), {
        'denim': ('牛仔蓝', ('#2f5685', '#619ed2')), 'olive': ('橄榄', ('#454934', '#81844e')),
        'ink': ('墨黑', ('#282434', '#494359')), 'wheat': ('麦黄', ('#a36a33', '#e4b258')),
    }),
    'summer': Legs('shorts-bare', '夏日短裤', ('d', 'D'), ('k', 'K'), {
        'mint': ('薄荷', ('#22746d', '#61cba6')), 'coral': ('珊瑚', ('#aa4844', '#f58968')),
        'sky': ('天蓝', ('#396a9d', '#6bb8dc')), 'navy': ('藏青', ('#243052', '#444d77')),
    }),
}


@dataclass(frozen=True)
class Overlay:
    """Something drawn over a head, in the head's own columns; `bottom` is its last row, the mouth's row being -2."""
    label: str
    rows: tuple[str, ...]
    colors: dict[str, str]
    bottom: int
    axis: int = 8
    ramps: tuple[str, ...] = ()

    def cell(self) -> Cell:
        colors = {'o': OUTLINE, **self.colors}
        rows, colors = rim_lines(self.rows, self.ramps, colors, set()) if self.ramps else (self.rows, colors)
        return _cell(Part(rows=rows, axis=self.axis, colors=colors, ramps=self.ramps), colors, self.bottom)


# Keep the ties and rounded tops of tails beside the band.
TAIL_ROWS = {'ponytail': 2, 'twin-tails': 2, 'high-tail': 3, 'side-tail': 3}

# The band ends at -8, just above the fringe. Only the brim extends past the temples.
HATS = {
    'post': Overlay('邮差帽', (
        '...oooooooooo..', '..oLLLLLLLLLLo.', '..oMLMMMMMMMMo.', '..oMLMMMYYMMMo.',
        '..oMMMMMYYMMMo.', '..oKKKKKKKKKKo.', '..oKKKKKKKKKKooo', '...........VVVVV',
    ), {'L': '#78b48c', 'M': '#3c7a5a', 'D': '#235040', 'K': '#1e4a37', 'Y': '#ffc23c', 'V': '#0d1418'}, -6, ramps=('DML',)),
    'bear': Overlay('小熊帽', (
        '..ooo.....ooo..', '.oTTTo...oTTTo.', '.oTtTooooOTtTo.', '..oLLLLLLTTTo..',
        '.oTLLoTTTToTTo.', '.oTTTTTtottTTo.', '.ottttttttttto.',
    ), {'T': '#c48450', 't': '#965439', 'L': '#f4bd76', 'O': '#b67549'}, -8, ramps=('tTL',)),
    'racer': Overlay('赛车头盔', (
        '.....oooooo....', '...ooRRRWWRoo..', '..oRLLLRWWRRRo.', '.oRLRRRRWWRRRRo',
        '.oRRRRRRWWRRRRo', '.oDDDDDDDDDDDDo', '.oRRo..........', '.oDRo..........', '.oDDo..........',
    ), {'R': '#dc4541', 'L': '#ff9470', 'W': '#fff9db', 'D': '#453041'}, -5),
    'melon': Overlay('西瓜帽', (
        '.....oooooo....', '...ooLRRRRRoo..', '..oLRRoRRRoRRo.',
        '..oRRoRRRoRRRo.', '..oWWWWWWWWWWo.', '..oGGggGGggGGo.',
    ), {'R': '#f55360', 'L': '#ff8982', 'W': '#fff5be', 'G': '#288558', 'g': '#79bc51'}, -8),
    'grad': Overlay('学士帽', (
        '.......ooo.......', '....oooLLLooo....', '.oooLLLLLLLLLooo.', 'oDDDDDDDDDDDDDDDo',
        '..Y.oMMMMMMMo....', '..Y.oDDDDDDDo....', '.YYY.............', '.YYY.............',
    ), {'D': '#1e2037', 'M': '#343957', 'L': '#565c87', 'Y': '#f0a432'}, -6),
    'mushroom': Overlay('蘑菇帽', (
        '.....oooooo....', '...ooWWRRRRoo..', '..oRWWWRRRWWRo.', '.oRRRRRRRRWWRRo',
        '.oWWRRRWWRRRRRo', '.oRWRRRWWRRRRRo', '..oDDDDDDDDDDo.',
    ), {'R': '#db414a', 'W': '#fff4db', 'D': '#9b3038'}, -8, ramps=('DR',)),
    'hardhat': Overlay('安全帽', (
        '......ooooo.....', '....ooYyLYYoo...', '...oYLLyLLLYyo..', '..oYLLLyLYYYYyo.',
        '..oyyyyooyyyyyo.', '..oYYYYLLYYYYYYo', '...ooooooooooooo',
    ), {'y': '#bd6719', 'Y': '#ffbd24', 'L': '#ffe57b'}, -7, ramps=('yYL',)),
    'silk': Overlay('高礼帽', (
        '...ooooooooo...', '...oDMLMMMMo...', '...oDMLMMMMo...', '...oDMLMMMMo...',
        '...oRRRRRRRo...', '.ooMMMMMMMMMoo.', 'oDDDDDDDDDDDDDo',
    ), {'D': '#19192c', 'M': '#38384d', 'L': '#626582', 'R': '#e64858'}, -8),
    'cat': Overlay('猫耳帽', (
        '..oo........oo.', '..oMo......oMo.', '..oPoooooooPPo.', '..oPMMMLLLMMMo.',
        '..oMMMMLLLLMMo.', '..oDMMMMMMMMDo.', '..oDDDDDDDDDDo.',
    ), {'M': '#595571', 'P': '#eb9392', 'D': '#35314d', 'L': '#807d99'}, -8, ramps=('DML',)),
    'wizard': Overlay('巫师帽', (
        '.......ooooo....', '......oLLMoo....', '.....oLLMDo.....', '....oLLMMMDoo...',
        '...oLMMMYMMDDo..', '...oDDDYYYDDDo..', '.ooMMMMMYMMMMoo.', 'oDDDDDDDDDDDDDDo',
    ), {'L': '#ab8ee3', 'M': '#7252b8', 'D': '#412e78', 'Y': '#ffce48'}, -8, ramps=('DML',)),
    'santa': Overlay('圣诞帽', (
        '....oooooo.....', '..ooRLLLLRoo...', '.oRRRRRRLLRRo..', 'owwoDRRRRRRRRo.',
        'oWWoDRRRRRRRRo.', '.oowWWWWWWWWWwo', '..owwwwwwwwwwwo',
    ), {'D': '#921f36', 'R': '#d83244', 'L': '#ff7364', 'W': '#fffbed', 'w': '#c2cbe0'}, -8, ramps=('DRL', 'wW')),
    'captain': Overlay('船长帽', (
        '.....ooooooo....', '...oowWWWWWWoo..', '..owWWWWWWWWWWo.', '..owwwwwYYwwwo..',
        '..oDDDDYYYYDDo..', '..oDDDDDDDDDDDo.', '.........oooooo.',
    ), {'W': '#fffef6', 'w': '#c9d5e2', 'Y': '#ffbd29', 'D': '#243659'}, -7, ramps=('wW',)),
    'frog': Overlay('青蛙帽', (
        '...ooo....ooo..', '..oWWWo..oWWWo.', '..oWkWooooWkWo.', '..oLLLMMMMLLLo.',
        '..oLLMMMMMMMMo.', '..oMPMMMMMMPMo.', '..oDDDDDDDDDDo.',
    ), {'W': '#fff8e8', 'k': '#322143', 'P': '#ff917a', 'L': '#c2e674', 'M': '#82c354', 'D': '#35774b'}, -8, ramps=('DML',)),
    'cloche': Overlay('花边帽', (
        '.....oooooo....', '...ooLLLMMMoo..', '..oRRLMMMMMMMo.', '..oRYRdddddddo.',
        '.oMRRMMMMMMMMMo', 'oMMMMMMMMMMMMMo', 'oo...........oo',
    ), {'L': '#ffe2bf', 'M': '#f4ad86', 'R': '#c82d58', 'Y': '#ffdc58', 'd': '#85455a'}, -7, ramps=('dML',)),
    'beret': Overlay('贝雷帽', (
        '.........oo....', '.....ooooCro...', '...ooRRRRRRroo.', '.ooRRRCCCCCCcro',
        'oCCCCCCCCcccco.', '.ooccccccccco..',
    ), {'C': '#b83450', 'c': '#632238', 'R': '#f56772', 'r': '#913043'}, -8, ramps=('cCR',)),
    'bucket': Overlay('渔夫帽', (
        '.....ooooooo....', '....oLLLmmmdo...', '...oLLLmmmmddo..', '...oddddddDDDo..',
        '..omLLLLLmmmmdo.', '.oLmmmmmmmmmmddo', '.oo..........ooo',
    ), {'L': '#94dcc3', 'm': '#4ca39b', 'd': '#286578', 'D': '#23455c'}, -7, ramps=('DdmL',)),
    'crown': Overlay('王冠', (
        '.......oo......', '...oo.oLLo.oo..', '...oLoLmmLoLo..', '...ommmRRmmmo..',
        '...odLLRRLLdo..', '..ohhhhhhhhhho.',
    ), {'L': '#fff1a0', 'm': '#ffbf37', 'd': '#ac6223', 'R': '#e44056', 'h': '#613a2e'}, -8),
    'cap': Overlay('棒球帽', (
        '.....oooooo....',
        '...oocCVVVCoo..',
        '..occCCVVVVCCo.',
        '..occVCCVVCCCo.',
        '..ockkkkkkkCVVo',
        '............ooo',
    ), {'C': '#d63c32', 'c': '#8a2220', 'k': '#4a1210', 'V': '#f47a66'}, -7, ramps=('cCV',)),
    'beanie': Overlay('毛线帽', (
        '......oooo.....',
        '....ooZZzzoo...',
        '..ookKKVVVVKoo.',
        '..okKKKVVVVKKo.',
        '..okVKKKVVKKko.',
        '..okuukuukuuko.',
    ), {'K': '#2f78b8', 'k': '#1e4c80', 'u': '#4a94d4', 'V': '#7cbcea', 'Z': '#ffffff', 'z': '#c9d0dc'}, -8, ramps=('kKV', 'zZ')),
    'toque': Overlay('厨师帽', (
        '.....ooooooo...',
        '...ooTTTTTttoo.',
        '..otTTtTTTtTtgo',
        '..otTTtTTTtTtgo',
        '...otTTtTTtTgo.',
        '...ogttttttgo..',
        '...ogtTTTTTto..',
    ), {'T': '#fbfbf5', 't': '#cfd3dc', 'g': '#aeb4c2'}, -8, ramps=('gtT',)),
    'straw': Overlay('草帽', (
        '......oooooo.....',
        '....ooTTTTTtoo...',
        '...otTTTTTTttgo..',
        '...otTTTTTTttgo..',
        '...okrrrrrrrrko..',
        '.ootTTTTTTTTttgoo',
        'ogto.........otgo',
    ), {'T': '#daa140', 't': '#ab732d', 'g': '#8e460d', 'r': '#d23a30', 'k': '#8a1e24'}, -7, axis=9, ramps=('gtT', 'kr')),
}
_FRAMES = (
    '......jjj.jjjJ.',
    '....jjgGqjgGqJ.',
    '......jjj.jjj..',
)
GLASSES = {
    'round': Overlay('圆框', ('......jjj.jjj..', '....jjj.jjj.jj.', '......jjj.jjj..'), {'j': '#695149'}, -4),
    'red': Overlay('红框', ('.....rrrr.rrrr.', '....rr..rrr..r.', '......rr...rr..'), {'r': '#af2744'}, -4),
    'rimless': Overlay('半框', ('.....bbbb.bbbb.', '....bb..bbb..b.', '......cc...cc..'), {'b': '#394867', 'c': '#9ab5cb'}, -4),
    'shades': Overlay('墨镜', _FRAMES, {'j': '#1f2230', 'J': '#0e1018', 'g': '#3a4058', 'G': '#6a7498', 'q': '#2a2f42'}, -4),
    'mono': Overlay('单片镜', ('..........yyy..', '.........y..ly.', '..........yyy..', '............y..', '...........y...'), {'y': '#b77b25', 'l': '#fff5ba'}, -2),
    'visor': Overlay('护目镜', ('.....dddddddddd', '...dddLCLCCCCCd', '.....dCCTTTTTTd', '......dddddddd.'), {'d': '#29375f', 'L': '#c4fbff', 'C': '#55cfeb', 'T': '#378abb'}, -3),
    'hearts': Overlay('爱心镜', ('.....r.r..r.r..', '....rLRRrrLRRr.', '......rr...rr..', '......r....r...'), {'r': '#b42557', 'R': '#ff5574', 'L': '#ffbbce'}, -3),
    'patch': Overlay('眼罩', ('............kk.', '..........kk...', '........kk.....', '....kkkkkk.....', '......kkk......'), {'k': '#332435'}, -4),
}


@dataclass(frozen=True)
class Item:
    """Something held; `grip` is the cell of `rows` (column, row) that lies on the hand."""
    label: str
    rows: tuple[str, ...]
    colors: dict[str, str]
    grip: tuple[int, int]


# Edged in their own colour darkened, as furniture is (pieces.py), not in the figures' near-black.
ITEMS = {
    'coffee': Item('咖啡', (
        '..w.w..', '...w.w.', '.ddddd.', 'dkkkkkd', 'dWWWwdd', 'dWAAwd.', '.dWWd..', '.dddd..',
    ), {'w': '#c1c7d1', 'W': '#fff7e2', 'k': '#6f3b21', 'd': '#583746', 'A': '#429989'}, (2, 8)),
    'plant': Item('盆栽', (
        '....ggg', 'ggg.glg', 'glggmg.', '.gmgg..', '...g...', 'ddddddd', 'dTTTTTd', '.dtttd.', '..ddd..',
    ), {'g': '#205a46', 'l': '#a6dd57', 'm': '#54ad51', 'T': '#ffa669', 't': '#ce623d', 'd': '#813535'}, (2, 9)),
    'cake': Item('蛋糕', (
        '...r....', '..rRr...', '.dwwwd..', '.wWWWWd.', '.drrrrd.', '.wTTTTd.', 'bbbbbbbb',
    ), {'r': '#c62f4b', 'R': '#ff877a', 'w': '#d9a277', 'W': '#fff7df', 'T': '#ffd480', 'd': '#914631', 'b': '#456087'}, (3, 7)),
    'flower': Item('向日葵', (
        '..aaa..', '.aYYYa.', 'aYdddYa', 'aYdddYa', '.aYYYa.', '..aga..', '...g.gg', '.ggggg.', '..gg...', '...g...', '...g...', '...g...',
    ), {'a': '#ed8a23', 'Y': '#ffdc45', 'd': '#784426', 'g': '#348050'}, (3, 9)),
    'book': Item('书', (
        '.dddd.',
        'dAAAAd',
        'dAllAd',
        'dAAAAd',
        'dAAAAd',
        'dwwwwd',
        '.dddd.',
    ), {'d': '#8a4a0c', 'A': '#f2a52e', 'l': '#ffd98a', 'w': '#f6f0e2'}, (1, 7)),
    'console': Item('掌机', (
        '.ddddddd.',
        'dGGGGGGGd',
        'dGsssssGd',
        'dGsSsssGd',
        'dkGGGGrGd',
        '.ddddddd.',
    ), {'d': '#3c4660', 'G': '#c9d2e4', 's': '#3d9e60', 'S': '#8fd6a8', 'k': '#4a556f', 'r': '#e0564f'}, (2, 6)),
    'magnifier': Item('放大镜', (
        '..dddd.',
        '.dCCCCd',
        '.dCcCCd',
        '.dCCCCd',
        '..dddd.',
        'hhh....',
        'hh.....',
    ), {'d': '#3c4660', 'C': '#bfe6f2', 'c': '#ffffff', 'h': '#8a4a0c'}, (0, 6)),
    'flag': Item('小旗', (
        'pFFFFF.',
        'pFfFFFF',
        'pFFFFF.',
        'pFF....',
        'p......',
        'p......',
        'p......',
        'p......',
    ), {'p': '#8a5a2c', 'F': '#e0564f', 'f': '#ffd98a'}, (0, 7)),
    'camera': Item('相机', (
        '..ddd...', 'ddwwwddd', 'dwdddwrd', 'ddLBBddd', 'ddBBbddd', 'dddddddd',
    ), {'d': '#333249', 'w': '#bcc3d5', 'r': '#fc5b53', 'L': '#bcffff', 'B': '#5488af', 'b': '#244375'}, (2, 6)),
    'gift': Item('礼盒', (
        '.rr.rr.', '.rYrYr.', 'rrrrrrr', 'rYYrYYr', 'rrrrrrr', 'rWWrWWr', 'rYYrYYr', 'rrrrrrr',
    ), {'r': '#b63247', 'Y': '#ffba36', 'W': '#ffe878'}, (2, 8)),
    'ice': Item('冰淇淋', (
        '..rrr..', '.rWWPr.', 'rWPPPPr', 'rPPPPPr', '.ddddd.', '.dYTYd.', '..dYd..', '..dTd..', '...d...',
    ), {'r': '#c25975', 'P': '#ffacbf', 'W': '#fff3d0', 'Y': '#ffcf60', 'T': '#dc8433', 'd': '#934522'}, (3, 8)),
    'onigiri': Item('饭团', (
        '...dd..', '..dWWd.', '.dWWWWd', 'dWWKKWd', 'dwwKKwd', '.ddddd.',
    ), {'d': '#77636b', 'W': '#fffef4', 'w': '#dadbe1', 'K': '#1b4144'}, (2, 6)),
    'apple': Item('苹果', (
        '...b.gg', '...bgg.', '.rrbrr.', 'rWRRRRr', 'rRRRRRr', 'rRRRRrr', '.rrrrr.',
    ), {'g': '#4f963e', 'b': '#694230', 'W': '#ffdea5', 'r': '#b82939', 'R': '#ff594a'}, (2, 7)),
    'lantern': Item('灯笼', (
        '..ddd..', '.d...d.', '.ddddd.', 'rRYYYRr', 'rRYWYRr', 'rRYYYRr', '.ddddd.', '...r...', '...Y...',
    ), {'r': '#b42732', 'R': '#fe6434', 'd': '#66343a', 'Y': '#ffba33', 'W': '#fff4bc'}, (3, 7)),
    'flask': Item('烧瓶', (
        '..bbbb.', '...bWb.', '...bWb.', '..bWWbb', '.bWWWWb', 'bTLLLTb', 'bLWTLTb', '.bbbbb.',
    ), {'b': '#39507f', 'W': '#e2f8ff', 'T': '#178388', 'L': '#45dfb4'}, (2, 8)),
    'wand': Item('星星棒', (
        '...y...', '..yYy..', 'yyYWYyy', '.yYYYy.', '..yYy..', '.yypyy.', '...p...', '...p...', '...p...', '...p...', '...p...',
    ), {'y': '#e18c19', 'Y': '#ffe74a', 'W': '#fffbd8', 'p': '#96448f'}, (3, 9)),
    'burger': Item('汉堡', (
        '..dddd..', '.dYwYYd.', 'dYYYYwYd', 'gggggggg', 'drrrYYrd', 'dddddddd', '.dYYYYd.', '..dddd..',
    ), {'d': '#764328', 'w': '#fff3b9', 'Y': '#ffb743', 'r': '#ce4430', 'g': '#6b9b2f'}, (2, 8)),
    'envelope': Item('信封', (
        'bbbbbbbb', 'bWbWWbWb', 'bWWrrWWb', 'bWbWWbWb', 'bbbbbbbb',
    ), {'b': '#6b738e', 'W': '#fffbe4', 'r': '#ec4856'}, (2, 5)),
    'trophy': Item('奖杯', (
        '.yyyyy.', 'yyLYYyy', 'yYLRYYy', '.yyYyy.', '..yyy..', '...Y...', '..yyy..', '.ddddd.',
    ), {'y': '#b56a14', 'Y': '#ffcc2d', 'L': '#fff8a9', 'R': '#e45039', 'd': '#683c32'}, (2, 8)),
    'palette': Item('调色盘', (
        '..dddd.', '.dRYYWd', 'dRWWWGd', 'dWBWGGd', 'dBBWWd.', '.dWWd..', '..dd...',
    ), {'d': '#874c29', 'W': '#ffdc98', 'R': '#e73b42', 'B': '#396ecb', 'G': '#4b9f50', 'Y': '#ffa712'}, (2, 7)),
    'parcel': Item('包裹', (
        '.dddddd.', 'dTTWWTTd', 'dttWWttd', 'dTTTTTTd', 'dTWWTTTd', 'dtwwtttd', '.dddddd.',
    ), {'d': '#75422b', 'T': '#dd994f', 't': '#c87d35', 'W': '#fff0b5', 'w': '#edd6a2'}, (2, 7)),
    'car': Item('小汽车', (
        '..rrrr..', '.rWbWbr.', 'rRRRRRRr', 'rRRRRRYr', '.kkrrkk.',
    ), {'r': '#942839', 'R': '#fb5d4c', 'W': '#c6f6fa', 'b': '#4477aa', 'Y': '#ffea71', 'k': '#302840'}, (2, 5)),
    'toast': Item('吐司', (
        '.ddddd.', 'dTLLLTd', 'dLWLWLd', '.TLLLT.', '.TLdLT.', '.TTTTT.', '.ddddd.',
    ), {'d': '#8a4028', 'T': '#e29549', 'L': '#ffe6a3', 'W': '#794436'}, (2, 7)),
    'boba': Item('珍珠奶茶', (
        '....r..', '...r...', '.ddrdd.', 'dWWWWWd', '.dTTTd.', '.dTTTd.', '.dkTkd.', '.dTkkd.', '..ddd..',
    ), {'r': '#e54f69', 'W': '#fff2e1', 'd': '#8d584b', 'T': '#edbc82', 'k': '#3c2435'}, (2, 9)),
    'chick': Item('小鸡', (
        '...dd..', '..dYYd.', '.dYYkdo', 'dYYLYYo', 'dYLLYYd', '.dYYdd.', '..ooo..',
    ), {'d': '#bb7023', 'Y': '#ffdb42', 'L': '#fff48c', 'k': '#362429', 'o': '#f27c12'}, (2, 7)),
    'crystal': Item('水晶球', (
        '..ddd..', '.dWLpd.', 'dWLLppd', 'dLLpppd', '.dpppd.', '..ddd..', '.yyyyy.', '.bbbbb.',
    ), {'d': '#52408a', 'W': '#f9ffff', 'L': '#9cfafa', 'p': '#bc8af6', 'y': '#f6b832', 'b': '#794535'}, (2, 8)),
    'clock': Item('闹钟', (
        'rr...rr', 'r.ddd.r', '.dWkWd.', 'dWWkkWd', '.dWWWd.', '..ddd..', '.rr.rr.',
    ), {'r': '#db4141', 'd': '#743749', 'W': '#fff3c5', 'k': '#3c2937'}, (2, 7)),
    'basket': Item('野餐篮', (
        '..dddd..', '.d....d.', '.dRRGRd.', 'dWWRWWRd', 'dTTTTTTd', '.dYTYTd.', '.ddddd..',
    ), {'d': '#874626', 'T': '#dd9040', 'Y': '#ffcf76', 'R': '#cc3d48', 'G': '#499856', 'W': '#fff1d1'}, (2, 7)),
}

# Any top and legs will do to find a part that does not depend on them (see `check`).
_TOP, _LEGS = 'hoodie', 'chinos-sneakers'
_PROBE = ({'x': '#010203', 'X': '#040506', 'u': '#070809', 'k': '#010203', 'K': '#040506'},
          {'x': '#f1f2f3', 'X': '#f4f5f6', 'u': '#f7f8f9', 'k': '#f1f2f3', 'K': '#f4f5f6'})


def _breathed(pixels: Pixels, ankle: int) -> Pixels:
    """One layer of a cell on its in-breath: Cell.breathing, which cuts the whole cell above the shoes."""
    return {(x, y): c for (x, y), c in pixels.items() if y > ankle} | {(x, y + 1): c for (x, y), c in pixels.items() if y < ankle}


def body(tick: Tick, top: str, legs: str, top_colors: dict | None = None, legs_colors: dict | None = None):
    """A beat's top and legs (the band with them), and where the neck is."""
    upper, lower = Outfit(top, legs, top_colors=top_colors, legs_colors=legs_colors).layers(tick.pose)
    (nx, ny), ankle = lower.anchors['neck'], lower.anchors['ankle'][1]
    if tick.breathe:
        return _breathed(upper.pixels, ankle), _breathed(lower.pixels, ankle) | lower.band, (nx, ny + 1)
    return upper.pixels, lower.pixels | lower.band, (nx, ny)


def on_head(cell: Cell, tick: Tick, neck: tuple[int, int]) -> Pixels:
    """A head, or what is worn on it, where the beat puts it (figure.Figure.cell)."""
    placed = cell.moved(neck[0] + tick.head_at[0], neck[1] + tick.head_at[1])
    return (placed.mirrored() if tick.glance else placed).pixels


def hand(tick: Tick) -> tuple[int, int]:
    """The hand of the arm held out: its cell furthest out, the upper one."""
    upper, _, _ = body(tick, _TOP, _LEGS)
    skin = parse_color(SKIN['S'])
    cells = [point for point, colour in upper.items() if colour == skin]
    out = max(x for x, _ in cells)
    return out, min(y for x, y in cells if x == out)


def _each_beat():
    for act, (ticks, _) in ACTS.items():
        for beat, tick in enumerate(ticks):
            yield (act, beat), tick


def layers() -> tuple[dict[str, dict[tuple[str, int], Pixels]], dict[str, list[int]]]:
    """
    Every sheet by its path under OUT without the suffix, as the pixels of each beat, and for each
    act the row of each beat above which a head is not drawn under a hat.
    """
    sheets: dict[str, dict[tuple[str, int], Pixels]] = {}
    necks = {key: body(tick, _TOP, _LEGS)[2] for key, tick in _each_beat()}

    for style, (_, coloured) in TOP_STYLES.items():
        for name, colours in ([(f'{style}-{c}', ramp) for c, (_, ramp) in CLOTHS.items()] if coloured else [(style, None)]):
            sheets[f'top/{name}'] = {key: body(tick, style, _LEGS, top_colors=colours)[0] for key, tick in _each_beat()}

    for style, legs in LEG_STYLES.items():
        shod = {}
        for key, tick in _each_beat():
            a, b = (body(tick, _TOP, legs.part, legs_colors=probe)[1] for probe in _PROBE)
            shod[key] = {point for point in a if a[point] != b[point]}
        for name, (_, tones) in legs.colours.items():
            cloth = dict(zip(legs.cloth, tones))
            sheets[f'legs/{style}-{name}'] = {
                key: {p: c for p, c in body(tick, _TOP, legs.part, legs_colors=cloth)[1].items() if p not in shod[key]}
                for key, tick in _each_beat()
            }
        for name, (_, tones) in SHOES.items():
            worn = dict(zip(legs.shoe, tones))
            sheets[f'shoes/{style}-{name}'] = {
                key: {p: c for p, c in body(tick, _TOP, legs.part, legs_colors=worn)[1].items() if p in shod[key]}
                for key, tick in _each_beat()
            }

    for style in HEAD_STYLES:
        own = {role: colour for role, colour in HEADS[style].colors.items() if role not in 'HhLR'}
        for name, (_, ramp) in HAIRS.items():
            cell = Head(style, own | ramp).cell('front')
            sheets[f'head/{style}-{name}'] = {key: on_head(cell, tick, necks[key]) for key, tick in _each_beat()}
    for group, worn in (('glasses', GLASSES), ('hat', HATS)):
        for name, overlay in worn.items():
            cell = overlay.cell()
            sheets[f'{group}/{name}'] = {key: on_head(cell, tick, necks[key]) for key, tick in _each_beat()}

    for name, item in ITEMS.items():
        held = {}
        for key, tick in _each_beat():
            if not tick.pose.startswith('hold'):
                held[key] = {}
                continue
            hx, hy = hand(tick)
            held[key] = {
                (hx + x - item.grip[0], hy + y - item.grip[1]): parse_color(item.colors[ch])
                for y, row in enumerate(item.rows) for x, ch in enumerate(row) if ch != '.'
            }
        sheets[f'item/{name}'] = held

    # Under a hat the head's rows above the fringe row, its row -7, are not drawn.
    hat_line = {act: [necks[act, beat][1] + tick.head_at[1] - 7 for beat, tick in enumerate(ticks)] for act, (ticks, _) in ACTS.items()}
    return sheets, hat_line


def compose(sheets: dict, hat_line: dict, chosen: dict[str, str | None], key: tuple[str, int]) -> Pixels:
    """One beat of a figure as the page stacks it: `chosen` gives a sheet's name, or None, for each of ORDER."""
    out: Pixels = {}
    for layer in ORDER:
        if not chosen.get(layer):
            continue
        pixels = sheets[f'{layer}/{chosen[layer]}'][key]
        if layer == 'head' and chosen.get('hat'):
            style = chosen['head'].rsplit('-', 1)[0]
            cutoff = hat_line[key[0]][key[1]] - TAIL_ROWS.get(style, 0)
            pixels = {(x, y): c for (x, y), c in pixels.items() if y >= cutoff}
        out |= pixels
    return out


def check(sheets: dict, hat_line: dict) -> None:
    """The sheets stacked are the figure figure.py draws, and the hand is where every top puts it."""
    from .figure import Figure
    from .parts import Head, Outfit

    def figure(head, top, legs, *, head_colors=None, body_colors=None, legs_colors=None):
        return Figure(Head(head, head_colors), Outfit(top, legs, top_colors=body_colors, legs_colors=legs_colors))

    for head, top, dye, legs, cloth, shoes in (('tousled', 'hoodie', 'sage', 'trousers', 'khaki', 'white'),
                                               ('flat-top', 'workwear', 'sky', 'wide', 'denim', 'jade'),
                                               ('lob', 'wrap', 'peach', 'boots', 'plum', 'rose'),
                                               ('flip', 'duck', 'coffee', 'summer', 'mint', 'lilac'),
                                               ('ponytail', 'sailor', None, 'skirt', 'blue', 'brown'),
                                               ('bowl', 'lab-coat', None, 'shorts', 'navy', 'black')):
        style = LEG_STYLES[legs]
        person = figure(head, top, style.part, head_colors=HAIRS['ink'][1], body_colors=CLOTHS[dye][1] if dye else None,
                        legs_colors=dict(zip(style.cloth, style.colours[cloth][1])) | dict(zip(style.shoe, SHOES[shoes][1])))
        chosen = {'top': f'{top}-{dye}' if dye else top, 'legs': f'{legs}-{cloth}', 'shoes': f'{legs}-{shoes}', 'head': f'{head}-ink'}
        for key, tick in _each_beat():
            drawn = person.cell(tick)
            if compose(sheets, hat_line, chosen, key) != drawn.pixels | drawn.band:
                raise AssertionError(f'{head}, {top}, {legs}: the sheets stacked are not the figure on {key}')
    for key, tick in _each_beat():
        if key[0] in ('hold', 'carry'):
            hands = {top: max((x, -y) for (x, y), c in body(tick, top, _LEGS)[0].items() if c == parse_color(SKIN['S'])) for top in TOP_STYLES}
            x, y = hand(tick)
            nx, ny = body(tick, _TOP, _LEGS)[2]
            if set(hands.values()) != {(nx + 6, -ny - 4)}:
                raise AssertionError(f'palm moved relative to the shoulder on {key}: {hands}')
            for item in ITEMS:
                held = sheets[f'item/{item}'][key]
                if (x, y - 1) not in held or (x - 1, y) in held:
                    raise AssertionError(f'{item} misses or hides the palm on {key}')


def write() -> dict:
    sheets, hat_line = layers()
    check(sheets, hat_line)
    xs = [x for beats in sheets.values() for pixels in beats.values() for x, _ in pixels]
    ys = [y for beats in sheets.values() for pixels in beats.values() for _, y in pixels]
    left, top = min(xs), min(ys)
    w, h = max(xs) - left + 1, max(ys) - top + 1
    from PIL import Image
    if OUT.exists():
        shutil.rmtree(OUT)      # only this module writes there
    rows = list(ACTS)
    for name, beats in sheets.items():
        image = Image.new('RGBA', (w * COLUMNS, h * len(rows)))
        for (act, beat), pixels in beats.items():
            for (x, y), colour in pixels.items():
                image.putpixel((beat * w + x - left, rows.index(act) * h + y - top), colour)
        path = OUT / f'{name}.png'
        path.parent.mkdir(parents=True, exist_ok=True)
        image.save(path, optimize=True)

    def swatch(ramp: dict[str, str], role: str) -> str:
        return ramp[role]

    manifest = {
        'cell': {'w': w, 'h': h},
        'columns': COLUMNS,
        'acts': {act: {'row': row, 'cells': len(ticks), 'beat': beat} for row, (act, (ticks, beat)) in enumerate(ACTS.items())},
        'hatLine': {act: [y - top for y in line] for act, line in hat_line.items()},
        'order': list(ORDER),
        'heads': [{'id': style, 'label': label, 'tailRows': TAIL_ROWS.get(style, 0)} for style, label in HEAD_STYLES.items()],
        'hairs': [{'id': name, 'label': label, 'swatch': swatch(ramp, 'h')} for name, (label, ramp) in HAIRS.items()],
        'tops': [{'id': style, 'label': label, 'coloured': coloured} for style, (label, coloured) in TOP_STYLES.items()],
        'cloths': [{'id': name, 'label': label, 'swatch': swatch(ramp, 'm')} for name, (label, ramp) in CLOTHS.items()],
        'legs': [{'id': style, 'label': legs.label,
                  'colours': [{'id': name, 'label': label, 'swatch': tones[1]} for name, (label, tones) in legs.colours.items()]}
                 for style, legs in LEG_STYLES.items()],
        'shoes': [{'id': name, 'label': label, 'swatch': tones[1]} for name, (label, tones) in SHOES.items()],
        'glasses': [{'id': name, 'label': overlay.label} for name, overlay in GLASSES.items()],
        'hats': [{'id': name, 'label': overlay.label} for name, overlay in HATS.items()],
        'items': [{'id': name, 'label': item.label} for name, item in ITEMS.items()],
    }
    MANIFEST.write_text(json.dumps(manifest, indent='\t', ensure_ascii=False) + '\n')
    return {'sheets': sheets, 'hat_line': hat_line, 'cell': (w, h), 'origin': (-left, -top)}


def sheet(made: dict, path: Path, scale: int = 4) -> None:
    """Every option of every part on one figure, standing, and the held things in the hand: to look at."""
    from PIL import Image, ImageDraw
    sheets, hat_line, (w, h), (ox, oy) = made['sheets'], made['hat_line'], made['cell'], made['origin']
    base = {'top': 'hoodie-sage', 'legs': 'trousers-khaki', 'shoes': 'trousers-brown', 'head': 'tousled-chestnut'}
    groups = {
        'head': [{'head': f'{s}-chestnut'} for s in HEAD_STYLES],
        'hair': [{'head': f'side-part-{c}'} for c in HAIRS],
        'top': [{'top': f'{s}-blue' if coloured else s} for s, (_, coloured) in TOP_STYLES.items()],
        'cloth': [{'top': f'cardigan-{c}'} for c in CLOTHS],
        'legs': [{'legs': f'{s}-{c}', 'shoes': f'{s}-brown'} for s, legs in LEG_STYLES.items() for c in legs.colours],
        'shoes': [{'shoes': f'trousers-{c}'} for c in SHOES] + [{'legs': 'skirt-blue', 'shoes': f'skirt-{c}'} for c in SHOES],
        'glasses': [{'glasses': g} for g in GLASSES] + [{'glasses': 'round', 'head': 'bob-clip-ink'}],
        'hat': [{'hat': hat, 'head': f'{s}-chestnut'} for hat in HATS for s in ('tousled', 'ponytail', 'bob-clip')],
        'item': [{'item': i} for i in ITEMS] + [{'item': 'book', 'hat': 'cap', 'glasses': 'round'}],
    }
    cw, ch = (w + 2) * scale, (h + 2) * scale
    columns = max(len(g) for g in groups.values())
    out = Image.new('RGBA', (columns * cw + 60, len(groups) * ch), (250, 248, 243, 255))
    pen = ImageDraw.Draw(out)
    for row, (label, options) in enumerate(groups.items()):
        pen.text((4, row * ch + ch // 2), label, fill=(60, 45, 35, 255))
        for col, option in enumerate(options):
            key = ('hold', 0) if 'item' in option else ('idle', 0)
            cell = Image.new('RGBA', (w, h))
            for (x, y), colour in compose(sheets, hat_line, base | option, key).items():
                cell.putpixel((x + ox, y + oy), colour)
            out.alpha_composite(cell.resize((w * scale, h * scale), Image.NEAREST), (60 + col * cw, row * ch + scale))
    out.convert('RGB').save(path)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--sheet', type=Path, help='also draw every option on one figure to this file')
    args = parser.parse_args()
    made = write()
    w, h = made['cell']
    print(f'wrote {len(made["sheets"])} sheets ({COLUMNS}x{len(ACTS)} cells of {w}x{h}) to {OUT.relative_to(REPO_ROOT)}/ '
          f'and {MANIFEST.relative_to(REPO_ROOT)}')
    if args.sheet:
        sheet(made, args.sheet)
        print(f'wrote {args.sheet}')


if __name__ == '__main__':
    main()
