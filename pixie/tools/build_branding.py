#!/usr/bin/env python3
"""Generate Pixie Code icons and installer images.

Reads the brand kit in branding/logo/PixieCode-brand and writes every file
that replaces a VSCodium image into pixie/overlay/. That folder is copied on
top of the VS Code sources by pixie/prepare_pixie.sh during the build.

Run it again whenever the brand kit changes:

    python pixie/tools/build_branding.py

File-type icons (python.ico, json.icns, ...) are made like VSCodium makes
them: the original VS Code icon plus a Pixie badge in the corner. The
originals are downloaded once from github.com/microsoft/vscode (the tag in
upstream/stable.json) and cached in pixie/tools/.cache/.

Needs: Python 3.9+ and Pillow (pip install pillow).
"""

from __future__ import annotations

import json
import re
import shutil
import sys
import urllib.request
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
BRAND = ROOT / "branding" / "logo" / "PixieCode-brand"
OUT = ROOT / "pixie" / "overlay"
CACHE = Path(__file__).resolve().parent / ".cache"
VSCODIUM_STABLE = ROOT / "src" / "stable"

INK = "#2A1B4A"
PINK = "#F472B6"
CREAM = "#FBF7F0"
PAPER = "#F5F6F7"  # background VS Code file-type icons use behind the badge


def brand(rel: str) -> Path:
    path = BRAND / rel
    if not path.exists():
        sys.exit(f"missing brand file: {path}")
    return path


def out(rel: str) -> Path:
    path = OUT / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    return path


def app_icon(size: int) -> Image.Image:
    """The app icon (cream rounded square) at the requested size."""
    src = Image.open(brand("png/app-icon/pixie-app-icon-1024.png")).convert("RGBA")
    return src.resize((size, size), Image.LANCZOS)


def mark(width: int) -> Image.Image:
    """The dog-in-braces mark, no background, scaled to a width."""
    src = Image.open(brand("png/mark/pixie-mark-h1024.png")).convert("RGBA")
    height = round(src.height * width / src.width)
    return src.resize((width, height), Image.LANCZOS)


def paste_center(canvas: Image.Image, img: Image.Image) -> None:
    x = (canvas.width - img.width) // 2
    y = (canvas.height - img.height) // 2
    canvas.alpha_composite(img, (x, y)) if canvas.mode == "RGBA" else canvas.paste(img, (x, y), img)


# --- Windows -----------------------------------------------------------------

def build_windows() -> None:
    shutil.copyfile(brand("windows/pixie.ico"), out("resources/win32/code.ico"))

    tile70 = Image.new("RGBA", (70, 70), (0, 0, 0, 0))
    paste_center(tile70, app_icon(45))
    tile70.save(out("resources/win32/code_70x70.png"))

    tile150 = Image.new("RGBA", (150, 150), (0, 0, 0, 0))
    tile150.alpha_composite(app_icon(64), (43, 25))
    tile150.save(out("resources/win32/code_150x150.png"))

    out("resources/win32/VisualElementsManifest.xml").write_text(
        '<Application xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">\n'
        "\t<VisualElements\n"
        f'\t\tBackgroundColor="{INK}"\n'
        '\t\tShowNameOnSquare150x150Logo="on"\n'
        '\t\tSquare150x150Logo="resources\\app\\resources\\win32\\code_150x150.png"\n'
        '\t\tSquare70x70Logo="resources\\app\\resources\\win32\\code_70x70.png"\n'
        '\t\tForegroundText="light"\n'
        '\t\tShortDisplayName="Pixie Code" />\n'
        "</Application>\n",
        encoding="utf-8",
    )

    # Installer wizard: tall side image (cream, Pixie centered) ...
    big = {100: (164, 314), 125: (192, 386), 150: (246, 459), 175: (273, 556),
           200: (328, 604), 225: (355, 700), 250: (410, 797)}
    for scale, (w, h) in big.items():
        canvas = Image.new("RGB", (w, h), CREAM)
        paste_center(canvas, mark(round(w * 0.8)))
        canvas.save(out(f"resources/win32/inno-big-{scale}.bmp"))

    # ... and the small header image (white, app icon).
    small = {100: (55, 55, 44), 125: (64, 68, 52), 150: (83, 80, 63), 175: (92, 97, 76),
             200: (110, 106, 86), 225: (119, 123, 103), 250: (138, 140, 116)}
    for scale, (w, h, logo) in small.items():
        canvas = Image.new("RGB", (w, h), "white")
        paste_center(canvas, app_icon(logo))
        canvas.save(out(f"resources/win32/inno-small-{scale}.bmp"))


# --- macOS -------------------------------------------------------------------

def build_macos() -> None:
    shutil.copyfile(brand("macos/pixie.icns"), out("resources/darwin/code.icns"))


# --- Linux -------------------------------------------------------------------

def write_xpm(img: Image.Image, path: Path) -> None:
    """Pillow reads XPM but cannot write it, so write a simple one by hand."""
    rgba = img.convert("RGBA")
    alpha = rgba.getchannel("A")
    pal = rgba.convert("RGB").quantize(colors=255)
    colors = pal.getpalette()[: 255 * 3]
    chars = "".join(chr(c) for c in range(35, 127) if chr(c) not in '"\\')
    code = lambda i: chars[i // len(chars)] + chars[i % len(chars)]  # noqa: E731
    transparent = "  "

    lines = [f'"{img.width} {img.height} 256 2",', f'"{transparent} c None",']
    for i in range(255):
        r, g, b = colors[i * 3: i * 3 + 3]
        lines.append(f'"{code(i)} c #{r:02X}{g:02X}{b:02X}",')
    px, pa = pal.load(), alpha.load()
    for y in range(img.height):
        row = "".join(transparent if pa[x, y] < 128 else code(px[x, y]) for x in range(img.width))
        lines.append(f'"{row}"' + ("," if y < img.height - 1 else ""))
    path.write_text("/* XPM */\nstatic char * code_xpm[] = {\n" + "\n".join(lines) + "\n};\n", encoding="ascii")


def build_linux() -> None:
    app_icon(1024).save(out("resources/linux/code.png"))
    shutil.copyfile(brand("svg/pixie-app-icon.svg"), out("resources/linux/code.svg"))
    write_xpm(app_icon(256), out("resources/linux/rpm/code.xpm"))


# --- Web / server -----------------------------------------------------------

def build_server() -> None:
    shutil.copyfile(brand("windows/pixie.ico"), out("resources/server/favicon.ico"))
    app_icon(192).save(out("resources/server/code-192.png"))
    app_icon(512).save(out("resources/server/code-512.png"))


# --- Workbench SVGs ---------------------------------------------------------

def build_workbench() -> None:
    # Icon used in the title bar and the About / welcome views.
    svg = brand("svg/pixie-app-icon.svg").read_text(encoding="utf-8")
    svg = svg.replace('width="256" height="256"', 'width="1024" height="1024"', 1)
    out("src/vs/workbench/browser/media/code-icon.svg").write_text(svg, encoding="utf-8")

    # Watermark of the empty editor: the mark in one flat colour per theme,
    # matching the colours VS Code uses for its own letterpress.
    mark_svg = brand("svg/pixie-mark.svg").read_text(encoding="utf-8")
    themes = {
        "dark": ("#B2B2B2", "0.3"),
        "light": ("#B2B2B2", "0.1"),
        "hcDark": ("#3C3C3C", "1"),
        "hcLight": ("#B2B2B2", "1"),
    }
    for theme, (color, opacity) in themes.items():
        flat = re.sub(r'(fill|stroke)="#[0-9A-Fa-f]{6}"', rf'\1="{color}"', mark_svg)
        flat = flat.replace("<title>Pixie</title>", f'<title>Pixie</title>\n  <g opacity="{opacity}">', 1)
        flat = flat.replace("</svg>\n</svg>", "</svg>\n  </g>\n</svg>", 1)
        out(f"src/vs/workbench/browser/parts/editor/media/letterpress-{theme}.svg").write_text(flat, encoding="utf-8")


# --- File-type icons ---------------------------------------------------------

def upstream_tag() -> str:
    return json.loads((ROOT / "upstream" / "stable.json").read_text())["tag"]


def vscode_original(rel: str) -> Path:
    tag = upstream_tag()
    cached = CACHE / tag / rel
    if not cached.exists():
        cached.parent.mkdir(parents=True, exist_ok=True)
        url = f"https://raw.githubusercontent.com/microsoft/vscode/{tag}/{rel}"
        print(f"  downloading {url}")
        urllib.request.urlretrieve(url, cached)
    return cached


def build_file_types() -> None:
    names_win = sorted(p.stem for p in (VSCODIUM_STABLE / "resources/win32").glob("*.ico") if p.stem != "code")
    names_mac = sorted(p.stem for p in (VSCODIUM_STABLE / "resources/darwin").glob("*.icns") if p.stem != "code")

    badge64 = Image.new("RGBA", (64, 64), PAPER)
    badge64.alpha_composite(app_icon(64))
    for name in names_win:
        src = Image.open(vscode_original(f"resources/win32/{name}.ico"))
        src.size = (256, 256)
        img = src.convert("RGBA")
        img.alpha_composite(badge64, (150, 185))
        img.save(out(f"resources/win32/{name}.ico"),
                 sizes=[(s, s) for s in (256, 128, 96, 64, 48, 32, 24, 20, 16)])

    corner = Image.open(ROOT / "icons" / "corner_512.png").convert("RGBA")
    badge128 = app_icon(128)
    for name in names_mac:
        src = Image.open(vscode_original(f"resources/darwin/{name}.icns"))
        src.size = (512, 512)
        img = src.convert("RGBA")
        img.alpha_composite(corner, (323, 365))
        # The original VS Code badge sits at about (327,372)-(478,502):
        # cover it with a white plate, then put Pixie in the middle of it.
        ImageDraw.Draw(img).rounded_rectangle((324, 368, 482, 506), radius=14, fill="white")
        img.alpha_composite(badge128, (339, 373))
        img.save(out(f"resources/darwin/{name}.icns"))


def main() -> None:
    steps = [build_windows, build_macos, build_linux, build_server, build_workbench, build_file_types]
    for step in steps:
        print(step.__name__)
        step()
    print(f"done -> {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
