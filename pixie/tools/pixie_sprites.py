"""Pixie in pixel art: a cream shih tzu with a pink bow.

Each sprite is a grid of palette letters ("." is transparent). Parts (head, body,
feet, tail) are composed into frames of the same size.

  python pixie/tools/pixie_sprites.py           writes the TypeScript sprites file
  python pixie/tools/pixie_sprites.py --png out.png   preview of all frames (needs Pillow)
"""
import json, os, sys

PALETTE = {
    'o': '#2A1B4A',  # outline / ink
    'w': '#FBF7F0',  # cream fur
    's': '#E8DCCB',  # fur shade
    'd': '#CDB89C',  # ear / darker fur
    'e': '#1A1030',  # eye
    'h': '#FFFFFF',  # eye highlight
    'n': '#1A1030',  # nose
    'p': '#F472B6',  # pink: bow, tongue
    'q': '#C2417F',  # dark pink
    'b': '#C6F04A',  # ball
    'B': '#8DB82B',  # ball shade
    'k': '#D9A05B',  # cookie
    'K': '#8A5A2B',  # cookie chips
}

HEAD = [
    "......opo.opo.....",
    "......oppqppo.....",
    "......opo.opo.....",
    ".....oowwwwwoo....",
    "....owwwwwwwwwo...",
    "...owwwwwwwwwwwo..",
    "..owwwwwwwwweewo..",
    "..owddwwwwwweewwoo",
    ".owdddswwwwwwwwwnn",
    ".owdddsswwwwwwwwno",
    ".owdddsswwwwwwpwo.",
    ".owddddswwwwwwpwo.",
    "..owdddswwwswwwo..",
    "..owdddoswwssso...",
    "...oddo.ooooo.....",
    "....oo............",
]

HEAD_BLINK = list(HEAD)
HEAD_BLINK[6] = HEAD[6].replace('eewo', 'wwwo')
HEAD_BLINK[7] = HEAD[7].replace('weeww', 'woooo'[:5]).replace('weew', 'woow')

BODY = {
    'stand': [
        "....oooooooooooo....",
        "..oowwwwwwwwwwwwoo..",
        ".owwwwwwwwwwwwwwwwo.",
        "owswwwwwwwwwwwwwwwwo",
        "owsswwwwwwwwwwwwwwwo",
        "owssswwwwwwwwwwwwwso",
        "owsssssswwwwwwwwssso",
        "odsssssssswwwwsssdso",
        "odsdssdsssssssdssdo.",
        ".ododdoddo.odddodo..",
    ],
    'sit': [
        "....oooooo....",
        "..oowwwwwwo...",
        ".owwwwwwwwwo..",
        "owswwwwwwwwwo.",
        "owsswwwwwwwwo.",
        "owssswwwwwwwwo",
        "owssssswwwwwwo",
        "odsssssswwwwso",
        "odssssssssswso",
        "odsdssdssdssdo",
        ".oddoddoddodo.",
    ],
    'lie': [
        "......oooooooooo....",
        "...oowwwwwwwwwwwoo..",
        ".oowwwwwwwwwwwwwwwo.",
        "owsswwwwwwwwwwwwwwwo",
        "odsssssswwwwwwwwssso",
        "odsdssdsssssssssdsso",
        ".oooooooooooooooooo.",
    ],
}

FEET = {
    'stand': ["..owo.owo...owo.owo.", "..ooo.ooo...ooo.ooo."],
    'run1':  ["owo....owo.owo....owo", "oo.....ooo.ooo.....oo"],
    'run2':  ["....owoowo...owoowo..", "....oooooo...oooooo.."],
    'sit':   ["..owo.....owo.", "..ooo.....ooo."],
    'paws':  ["owwoowwo", "oooooooo"],
}

PAW_UP = [
    "..ooo",
    ".owwwo",
    "owwwo.",
    "owwo..",
    ".oo...",
]

TAIL = [
    "..oooo....",
    ".owwwwoo..",
    "owwssswwo.",
    "owsooosswo",
    "owso..owwo",
    "owso...oo.",
    ".owo......",
]
TAIL_WAG = [
    "...oooo...",
    "..owwwwoo.",
    ".owwssswwo",
    ".owsoooswo",
    "owso..owo.",
    "owso...o..",
    ".owo......",
]

BALL = [
    ".ooo.",
    "obbBo",
    "obBbo",
    "oBbbo",
    ".ooo.",
]

COOKIE = [
    ".oooo.",
    "okkKko",
    "okKkko",
    ".oooo.",
]

HEART = [
    ".oo.oo.",
    "oppoppo",
    "oppppqo",
    ".oppqo.",
    "..oqo..",
    "...o...",
]

# Props for the newer games: a butterfly (wings open, wings closed) and a music note
BUTTERFLY = [
    [
        "pp...pp",
        "pqpopqp",
        ".ppopp.",
        "pqpopqp",
        "pp...pp",
    ],
    [
        "...o...",
        "..pop..",
        "..qoq..",
        "..pop..",
        ".......",
    ],
]

NOTE = [
    "..pp",
    "..pq",
    "..p.",
    "ppp.",
    "ppp.",
]

ZZZ = [
    "......oooo",
    "........o.",
    ".......o..",
    "......oooo",
    "ooooo.....",
    "...o......",
    "..o.......",
    ".o........",
    "ooooo.....",
]


def blit(canvas, sprite, x, y):
    for j, row in enumerate(sprite):
        for i, c in enumerate(row):
            if c != '.' and c != ' ':
                yy, xx = y + j, x + i
                if 0 <= yy < len(canvas) and 0 <= xx < len(canvas[0]):
                    canvas[yy][xx] = c


def frame(parts, w=34, h=26):
    canvas = [['.'] * w for _ in range(h)]
    for sprite, x, y in parts:
        blit(canvas, sprite, x, y)
    return [''.join(r) for r in canvas]


S, H = BODY, HEAD
FRAMES = {
    'stand':  frame([(TAIL, 0, 6), (S['stand'], 1, 12), (FEET['stand'], 1, 22), (H, 13, 3)]),
    'blink':  frame([(TAIL, 0, 6), (S['stand'], 1, 12), (FEET['stand'], 1, 22), (HEAD_BLINK, 13, 3)]),
    'run1':   frame([(TAIL, 0, 5), (S['stand'], 1, 11), (FEET['run1'], 1, 21), (H, 13, 2)]),
    'run2':   frame([(TAIL_WAG, 0, 6), (S['stand'], 1, 12), (FEET['run2'], 1, 22), (H, 13, 3)]),
    'run3':   frame([(TAIL, 0, 5), (S['stand'], 1, 11), (FEET['run1'], 2, 21), (H, 13, 2)]),
    'run4':   frame([(TAIL_WAG, 0, 6), (S['stand'], 1, 12), (FEET['run2'], 0, 22), (H, 13, 3)]),
    'jump':   frame([(TAIL_WAG, 0, 2), (S['stand'], 1, 8), (H, 14, -1)]),
    'sit':    frame([(TAIL, 1, 12), (S['sit'], 5, 12), (FEET['sit'], 5, 23), (H, 12, 0)]),
    'wag':    frame([(TAIL_WAG, 1, 12), (S['sit'], 5, 12), (FEET['sit'], 5, 23), (H, 12, 0)]),
    'paw':    frame([(TAIL_WAG, 1, 12), (S['sit'], 5, 12), (FEET['sit'], 5, 23), (H, 12, 0), (PAW_UP, 18, 17)]),
    'eat':    frame([(TAIL_WAG, 0, 6), (S['stand'], 1, 12), (FEET['stand'], 1, 22), (H, 14, 7), (COOKIE, 27, 21)]),
    'lie':    frame([(TAIL, 0, 12), (S['lie'], 1, 17), (H, 15, 9), (FEET['paws'], 26, 22)]),
    'sleep':  frame([(TAIL, 0, 12), (S['lie'], 1, 17), (HEAD_BLINK, 15, 9), (FEET['paws'], 26, 22), (ZZZ, 23, 0)]),
    'happy':  frame([(TAIL_WAG, 1, 12), (S['sit'], 5, 12), (FEET['sit'], 5, 23), (HEAD_BLINK, 12, 0), (HEART, 26, 0)]),
    'catch':  frame([(TAIL_WAG, 0, 2), (S['stand'], 1, 8), (H, 14, -1), (BALL, 28, 9)]),
}


def render(frames, path, scale=10):
    from PIL import Image
    names = list(frames)
    fw, fh = len(frames[names[0]][0]), len(frames[names[0]])
    per = 5
    rows = (len(names) + per - 1) // per
    img = Image.new('RGB', ((fw + 2) * per * scale, (fh + 2) * rows * scale), '#1E1E1E')
    px = img.load()
    for k, name in enumerate(names):
        ox = ((k % per) * (fw + 2) + 1) * scale
        oy = (k // per) * (fh + 2) * scale
        for j, row in enumerate(frames[name]):
            for i, c in enumerate(row):
                if c in PALETTE:
                    col = tuple(int(PALETTE[c][t:t + 2], 16) for t in (1, 3, 5))
                    for a in range(scale):
                        for b in range(scale):
                            px[ox + i * scale + a, oy + (j + 1) * scale + b] = col
    img.save(path)


TS_FILE = os.path.join(os.path.dirname(__file__), '..', 'overlay', 'src', 'vs', 'workbench', 'contrib', 'pixie', 'browser', 'pixieSprites.ts')


def write_ts(path):
    def rows(sprite, indent='\t\t'):
        return '[\n' + ''.join(f"{indent}'{r}',\n" for r in sprite) + indent[:-1] + ']'
    out = [
        '/*---------------------------------------------------------------------------------------------',
        ' *  Copyright (c) The Pixie Code contributors. All rights reserved.',
        ' *  Licensed under the MIT License. See LICENSE in the project root for license information.',
        ' *--------------------------------------------------------------------------------------------*/',
        '',
        '// Pixie in pixel art. Generated by pixie/tools/pixie_sprites.py: edit the sprites there.',
        '',
        'export const PIXIE_PALETTE: Readonly<Record<string, string>> = {',
        *[f"\t'{k}': '{v}'," for k, v in PALETTE.items()],
        '};',
        '',
        'export const PIXIE_FRAMES = {',
        *[f'\t{name}: {rows(frame)},' for name, frame in FRAMES.items()],
        '} as const;',
        '',
        'export type PixieFrame = keyof typeof PIXIE_FRAMES;',
        '',
        f'export const PIXIE_BALL = {rows(BALL, chr(9))};',
        '',
        'export const PIXIE_BUTTERFLY = [',
        *[f'\t{rows(wing, chr(9) * 2)},' for wing in BUTTERFLY],
        '];',
        '',
        f'export const PIXIE_NOTE = {rows(NOTE, chr(9))};',
        '',
    ]
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        f.write('\n'.join(out))


WEB_FILE = os.path.join(os.path.dirname(__file__), '..', '..', 'website', 'assets', 'pixie-sprites.js')


def write_web(path):
    data = {'palette': PALETTE, 'frames': FRAMES, 'ball': BALL, 'butterfly': BUTTERFLY, 'note': NOTE}
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        f.write('// Pixie in pixel art. Generated by pixie/tools/pixie_sprites.py: edit the sprites there.\n')
        f.write('window.PIXIE_SPRITES = ' + json.dumps(data, separators=(',', ':')) + ';\n')


if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[1] == '--png':
        render(FRAMES, sys.argv[2])
    else:
        write_ts(TS_FILE)
        print('Wrote', os.path.normpath(TS_FILE))
        if os.path.isdir(os.path.dirname(WEB_FILE)):
            write_web(WEB_FILE)
            print('Wrote', os.path.normpath(WEB_FILE))
