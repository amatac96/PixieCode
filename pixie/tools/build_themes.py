#!/usr/bin/env python3
"""Generate the Pixie Dark and Pixie Light color themes.

Each theme is defined once below as a small palette. This script expands it
into a full VS Code color theme, writes it to
pixie/overlay/extensions/theme-pixie/themes/, and checks that text colors
have enough contrast against the editor background (WCAG AA, 4.5:1; 3:1 for
comments and other secondary text).

    python pixie/tools/build_themes.py

Brand colors: ink #2A1B4A, pink #F472B6, cream #FBF7F0.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "pixie" / "overlay" / "extensions" / "theme-pixie" / "themes"

DARK = {
    "name": "Pixie Dark",
    "type": "dark",
    # surfaces, from deepest to lightest
    "bg0": "#150D26",   # title bar, activity bar, status bar
    "bg1": "#1A1130",   # side bar, panel, inactive tabs
    "bg2": "#1F1535",   # editor
    "bg3": "#2A1B4A",   # hover, current line, inputs (brand ink)
    "bg4": "#3A2862",   # borders that need to show, scrollbar
    "border": "#2A1B4A",
    "fg": "#EDE7F6",
    "fg_muted": "#A99BC4",
    "fg_faint": "#6E6190",
    "accent": "#F472B6",       # brand pink
    "accent_fg": "#2A1B4A",    # text on pink
    "accent_hover": "#F9A8D4",
    "selection": "#5B3F8C80",
    "find": "#F472B655",
    "error": "#FB7185",
    "warning": "#FCD34D",
    "info": "#7DD3FC",
    "success": "#86EFAC",
    "syntax": {
        "comment": "#8B7DAA",
        "keyword": "#F472B6",
        "storage": "#F472B6",
        "string": "#A7F3D0",
        "number": "#FDBA74",
        "constant": "#FDBA74",
        "function": "#C4B5FD",
        "type": "#7DD3FC",
        "variable": "#EDE7F6",
        "parameter": "#FBCFE8",
        "property": "#E9D5FF",
        "operator": "#A99BC4",
        "punctuation": "#A99BC4",
        "tag": "#F472B6",
        "attribute": "#FDBA74",
        "regexp": "#FCD34D",
        "escape": "#FCD34D",
        "heading": "#F472B6",
        "link": "#7DD3FC",
        "invalid": "#FB7185",
    },
}

LIGHT = {
    "name": "Pixie Light",
    "type": "light",
    "bg0": "#EFE7DA",
    "bg1": "#F5EFE5",
    "bg2": "#FBF7F0",   # editor (brand cream)
    "bg3": "#F1E9DC",
    "bg4": "#D9CDE6",
    "border": "#E3D8C8",
    "fg": "#2A1B4A",
    "fg_muted": "#5E4E7E",
    "fg_faint": "#8E82A6",
    "accent": "#BE185D",
    "accent_fg": "#FFFFFF",
    "accent_hover": "#DB2777",
    "selection": "#F472B640",
    "find": "#FCD34D80",
    "error": "#BE123C",
    "warning": "#A16207",
    "info": "#0369A1",
    "success": "#15803D",
    "syntax": {
        "comment": "#7A6E92",
        "keyword": "#BE185D",
        "storage": "#BE185D",
        "string": "#047857",
        "number": "#C2410C",
        "constant": "#C2410C",
        "function": "#6D28D9",
        "type": "#0369A1",
        "variable": "#2A1B4A",
        "parameter": "#9D174D",
        "property": "#7E22CE",
        "operator": "#5E4E7E",
        "punctuation": "#5E4E7E",
        "tag": "#BE185D",
        "attribute": "#B45309",
        "regexp": "#A16207",
        "escape": "#A16207",
        "heading": "#BE185D",
        "link": "#0369A1",
        "invalid": "#BE123C",
    },
}


def workbench(p: dict) -> dict:
    a = p["accent"]
    return {
        "focusBorder": a + "99",
        "foreground": p["fg"],
        "descriptionForeground": p["fg_muted"],
        "disabledForeground": p["fg_faint"],
        "errorForeground": p["error"],
        "icon.foreground": p["fg_muted"],
        "selection.background": p["selection"],
        "widget.border": p["border"],
        "widget.shadow": "#00000040",
        "sash.hoverBorder": a,
        "textLink.foreground": p["syntax"]["link"],
        "textLink.activeForeground": a,
        "textBlockQuote.background": p["bg1"],
        "textBlockQuote.border": a,
        "textCodeBlock.background": p["bg1"],
        "textPreformat.foreground": p["syntax"]["string"],
        "textSeparator.foreground": p["border"],

        "button.background": a,
        "button.foreground": p["accent_fg"],
        "button.hoverBackground": p["accent_hover"],
        "button.secondaryBackground": p["bg3"],
        "button.secondaryForeground": p["fg"],
        "button.secondaryHoverBackground": p["bg4"],
        "checkbox.background": p["bg3"],
        "checkbox.border": p["bg4"],
        "checkbox.foreground": p["fg"],
        "dropdown.background": p["bg3"],
        "dropdown.border": p["border"],
        "dropdown.foreground": p["fg"],
        "input.background": p["bg3"] if p["type"] == "dark" else "#FFFFFF",
        "input.border": p["border"],
        "input.foreground": p["fg"],
        "input.placeholderForeground": p["fg_faint"],
        "inputOption.activeBackground": a + "33",
        "inputOption.activeBorder": a,
        "inputValidation.errorBorder": p["error"],
        "inputValidation.warningBorder": p["warning"],
        "inputValidation.infoBorder": p["info"],
        "badge.background": a,
        "badge.foreground": p["accent_fg"],
        "progressBar.background": a,
        "scrollbarSlider.background": p["bg4"] + "80",
        "scrollbarSlider.hoverBackground": p["bg4"] + "B0",
        "scrollbarSlider.activeBackground": a + "80",

        "titleBar.activeBackground": p["bg0"],
        "titleBar.activeForeground": p["fg"],
        "titleBar.inactiveBackground": p["bg0"],
        "titleBar.inactiveForeground": p["fg_faint"],
        "titleBar.border": p["border"],
        "menu.background": p["bg1"],
        "menu.foreground": p["fg"],
        "menu.selectionBackground": a + "33",
        "menu.selectionForeground": p["fg"],
        "menu.separatorBackground": p["border"],
        "menu.border": p["border"],
        "commandCenter.background": p["bg1"],
        "commandCenter.foreground": p["fg_muted"],
        "commandCenter.border": p["border"],
        "commandCenter.activeBackground": p["bg3"],

        "activityBar.background": p["bg0"],
        "activityBar.foreground": a,
        "activityBar.inactiveForeground": p["fg_faint"],
        "activityBar.border": p["border"],
        "activityBar.activeBorder": a,
        "activityBarBadge.background": a,
        "activityBarBadge.foreground": p["accent_fg"],
        "activityBarTop.foreground": a,
        "activityBarTop.activeBorder": a,
        "activityBarTop.inactiveForeground": p["fg_faint"],

        "sideBar.background": p["bg1"],
        "sideBar.foreground": p["fg"],
        "sideBar.border": p["border"],
        "sideBarTitle.foreground": p["fg_muted"],
        "sideBarSectionHeader.background": p["bg1"],
        "sideBarSectionHeader.foreground": p["fg"],
        "sideBarSectionHeader.border": p["border"],

        "list.activeSelectionBackground": a + "33",
        "list.activeSelectionForeground": p["fg"],
        "list.activeSelectionIconForeground": p["fg"],
        "list.inactiveSelectionBackground": p["bg3"],
        "list.hoverBackground": p["bg3"] + "99",
        "list.focusOutline": a + "99",
        "list.highlightForeground": a,
        "list.errorForeground": p["error"],
        "list.warningForeground": p["warning"],
        "tree.indentGuidesStroke": p["bg4"],

        "editorGroup.border": p["border"],
        "editorGroupHeader.tabsBackground": p["bg1"],
        "editorGroupHeader.tabsBorder": p["border"],
        "tab.activeBackground": p["bg2"],
        "tab.activeForeground": p["fg"],
        "tab.activeBorderTop": a,
        "tab.inactiveBackground": p["bg1"],
        "tab.inactiveForeground": p["fg_muted"],
        "tab.hoverBackground": p["bg3"],
        "tab.border": p["border"],
        "tab.unfocusedActiveBorderTop": a + "66",
        "breadcrumb.foreground": p["fg_muted"],
        "breadcrumb.focusForeground": p["fg"],
        "breadcrumb.activeSelectionForeground": a,

        "editor.background": p["bg2"],
        "editor.foreground": p["fg"],
        "editorLineNumber.foreground": p["fg_faint"],
        "editorLineNumber.activeForeground": a,
        "editorCursor.foreground": a,
        "editor.lineHighlightBackground": p["bg3"] + "80",
        "editor.lineHighlightBorder": "#00000000",
        "editor.selectionBackground": p["selection"],
        "editor.inactiveSelectionBackground": p["selection"][:7] + "40",
        "editor.selectionHighlightBackground": p["selection"][:7] + "40",
        "editor.wordHighlightBackground": p["selection"][:7] + "40",
        "editor.findMatchBackground": p["find"],
        "editor.findMatchHighlightBackground": p["find"][:7] + "33",
        "editorBracketMatch.background": a + "22",
        "editorBracketMatch.border": a + "99",
        "editorIndentGuide.background1": p["bg3"],
        "editorIndentGuide.activeBackground1": p["bg4"],
        "editorWhitespace.foreground": p["bg4"],
        "editorRuler.foreground": p["bg3"],
        "editorCodeLens.foreground": p["fg_faint"],
        "editorError.foreground": p["error"],
        "editorWarning.foreground": p["warning"],
        "editorInfo.foreground": p["info"],
        "editorGutter.addedBackground": p["success"],
        "editorGutter.modifiedBackground": p["info"],
        "editorGutter.deletedBackground": p["error"],
        "editorOverviewRuler.border": "#00000000",
        "editorWidget.background": p["bg1"],
        "editorWidget.border": p["border"],
        "editorSuggestWidget.background": p["bg1"],
        "editorSuggestWidget.border": p["border"],
        "editorSuggestWidget.selectedBackground": a + "33",
        "editorSuggestWidget.highlightForeground": a,
        "editorHoverWidget.background": p["bg1"],
        "editorHoverWidget.border": p["border"],
        "peekView.border": a,
        "peekViewEditor.background": p["bg1"],
        "peekViewResult.background": p["bg1"],
        "peekViewTitle.background": p["bg0"],
        "minimap.selectionHighlight": a + "66",
        "minimap.findMatchHighlight": p["find"],

        "panel.background": p["bg1"],
        "panel.border": p["border"],
        "panelTitle.activeForeground": p["fg"],
        "panelTitle.activeBorder": a,
        "panelTitle.inactiveForeground": p["fg_muted"],
        "terminal.background": p["bg1"],
        "terminal.foreground": p["fg"],
        "terminalCursor.foreground": a,
        "terminal.selectionBackground": p["selection"],
        "terminal.ansiBlack": p["bg3"] if p["type"] == "dark" else p["fg"],
        "terminal.ansiRed": p["error"],
        "terminal.ansiGreen": p["syntax"]["string"],
        "terminal.ansiYellow": p["warning"],
        "terminal.ansiBlue": p["syntax"]["type"],
        "terminal.ansiMagenta": a,
        "terminal.ansiCyan": p["info"],
        "terminal.ansiWhite": p["fg"] if p["type"] == "dark" else p["fg_muted"],
        "terminal.ansiBrightBlack": p["fg_faint"],
        "terminal.ansiBrightRed": p["error"],
        "terminal.ansiBrightGreen": p["success"],
        "terminal.ansiBrightYellow": p["syntax"]["number"],
        "terminal.ansiBrightBlue": p["syntax"]["function"],
        "terminal.ansiBrightMagenta": p["accent_hover"],
        "terminal.ansiBrightCyan": p["syntax"]["type"],
        "terminal.ansiBrightWhite": "#FFFFFF" if p["type"] == "dark" else p["fg"],

        "statusBar.background": p["bg0"],
        "statusBar.foreground": p["fg_muted"],
        "statusBar.border": p["border"],
        "statusBar.debuggingBackground": a,
        "statusBar.debuggingForeground": p["accent_fg"],
        "statusBar.noFolderBackground": p["bg0"],
        "statusBarItem.remoteBackground": a,
        "statusBarItem.remoteForeground": p["accent_fg"],
        "statusBarItem.hoverBackground": p["bg3"],
        "statusBarItem.prominentBackground": p["bg3"],

        "notifications.background": p["bg1"],
        "notifications.border": p["border"],
        "notificationCenterHeader.background": p["bg0"],
        "notificationLink.foreground": a,
        "notificationsErrorIcon.foreground": p["error"],
        "notificationsWarningIcon.foreground": p["warning"],
        "notificationsInfoIcon.foreground": p["info"],
        "quickInput.background": p["bg1"],
        "quickInputList.focusBackground": a + "33",
        "pickerGroup.foreground": a,
        "pickerGroup.border": p["border"],
        "keybindingLabel.background": p["bg3"],
        "keybindingLabel.foreground": p["fg"],
        "keybindingLabel.border": p["bg4"],
        "keybindingLabel.bottomBorder": p["bg4"],

        "gitDecoration.addedResourceForeground": p["success"],
        "gitDecoration.modifiedResourceForeground": p["info"],
        "gitDecoration.deletedResourceForeground": p["error"],
        "gitDecoration.untrackedResourceForeground": p["syntax"]["string"],
        "gitDecoration.ignoredResourceForeground": p["fg_faint"],
        "gitDecoration.conflictingResourceForeground": p["warning"],

        "welcomePage.tileBackground": p["bg1"],
        "welcomePage.tileHoverBackground": p["bg3"],
        "welcomePage.progress.foreground": a,
        "walkThrough.embeddedEditorBackground": p["bg1"],
        "settings.headerForeground": p["fg"],
        "settings.modifiedItemIndicator": a,
        "extensionButton.prominentBackground": a,
        "extensionButton.prominentForeground": p["accent_fg"],
        "extensionButton.prominentHoverBackground": p["accent_hover"],
        "debugToolBar.background": p["bg1"],
        "charts.foreground": p["fg"],
        "charts.red": p["error"],
        "charts.yellow": p["warning"],
        "charts.blue": p["info"],
        "charts.green": p["success"],
        "charts.purple": p["syntax"]["function"],
        "charts.orange": p["syntax"]["number"],
    }


def tokens(p: dict) -> list:
    s = p["syntax"]
    rule = lambda name, scope, color, style=None: {  # noqa: E731
        "name": name,
        "scope": scope,
        "settings": {"foreground": color, **({"fontStyle": style} if style else {})},
    }
    return [
        rule("Comments", ["comment", "punctuation.definition.comment"], s["comment"], "italic"),
        rule("Keywords", ["keyword", "keyword.control", "storage.modifier"], s["keyword"]),
        rule("Storage", ["storage", "storage.type"], s["storage"]),
        rule("Operators", ["keyword.operator", "keyword.operator.assignment"], s["operator"]),
        rule("Strings", ["string", "string.quoted", "string.template"], s["string"]),
        rule("Escapes", ["constant.character.escape", "string.regexp"], s["escape"]),
        rule("Numbers", ["constant.numeric"], s["number"]),
        rule("Constants", ["constant.language", "constant.other", "variable.other.constant", "support.constant"], s["constant"]),
        rule("Functions", ["entity.name.function", "support.function", "meta.function-call entity.name.function"], s["function"]),
        rule("Types", ["entity.name.type", "entity.name.class", "support.type", "support.class", "entity.other.inherited-class", "storage.type.primitive"], s["type"]),
        rule("Variables", ["variable", "variable.other"], s["variable"]),
        rule("Parameters", ["variable.parameter"], s["parameter"], "italic"),
        rule("Properties", ["variable.other.property", "support.variable.property", "meta.object-literal.key", "support.type.property-name"], s["property"]),
        rule("This / self", ["variable.language"], s["keyword"], "italic"),
        rule("Punctuation", ["punctuation", "meta.brace", "punctuation.separator", "punctuation.terminator"], s["punctuation"]),
        rule("Template expressions", ["punctuation.definition.template-expression", "punctuation.section.embedded"], s["keyword"]),
        rule("Tags", ["entity.name.tag", "punctuation.definition.tag"], s["tag"]),
        rule("Attributes", ["entity.other.attribute-name"], s["attribute"], "italic"),
        rule("CSS selectors", ["entity.other.attribute-name.class.css", "entity.other.attribute-name.id.css"], s["function"]),
        rule("Markdown headings", ["markup.heading", "entity.name.section"], s["heading"], "bold"),
        rule("Markdown bold", ["markup.bold"], s["number"], "bold"),
        rule("Markdown italic", ["markup.italic"], s["parameter"], "italic"),
        rule("Markdown code", ["markup.inline.raw", "markup.fenced_code"], s["string"]),
        rule("Links", ["markup.underline.link", "string.other.link"], s["link"], "underline"),
        rule("Quotes", ["markup.quote"], s["comment"], "italic"),
        rule("Diff inserted", ["markup.inserted"], p["success"]),
        rule("Diff deleted", ["markup.deleted"], p["error"]),
        rule("Diff changed", ["markup.changed"], p["info"]),
        rule("Decorators", ["meta.decorator", "entity.name.function.decorator", "punctuation.decorator"], s["number"], "italic"),
        rule("JSON keys", ["support.type.property-name.json"], s["property"]),
        rule("Invalid", ["invalid", "invalid.illegal"], s["invalid"], "underline"),
    ]


def semantic(p: dict) -> dict:
    s = p["syntax"]
    return {
        "parameter": {"foreground": s["parameter"], "italic": True},
        "property": s["property"],
        "enumMember": s["constant"],
        "variable.readonly": s["constant"],
        "function": s["function"],
        "method": s["function"],
        "class": s["type"],
        "interface": s["type"],
        "type": s["type"],
        "typeParameter": s["type"],
        "namespace": s["type"],
        "decorator": {"foreground": s["number"], "italic": True},
    }


# --- contrast check ------------------------------------------------------------

def luminance(hex_color: str) -> float:
    rgb = [int(hex_color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    lin = [c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]


def contrast(a: str, b: str) -> float:
    la, lb = sorted((luminance(a), luminance(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def check(p: dict) -> list[str]:
    problems = []
    bg = p["bg2"]
    secondary = {"comment", "punctuation", "operator"}
    for name, color in p["syntax"].items():
        need = 3.0 if name in secondary else 4.5
        ratio = contrast(color, bg)
        if ratio < need:
            problems.append(f"{p['name']}: {name} {color} on {bg} = {ratio:.2f} (needs {need})")
    for key, need in (("fg", 4.5), ("fg_muted", 4.5)):
        for surface in ("bg0", "bg1", "bg2"):
            ratio = contrast(p[key], p[surface])
            if ratio < need:
                problems.append(f"{p['name']}: {key} on {surface} = {ratio:.2f} (needs {need})")
    ratio = contrast(p["accent_fg"], p["accent"])
    if ratio < 4.5:
        problems.append(f"{p['name']}: button text on accent = {ratio:.2f} (needs 4.5)")
    return problems


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    problems = []
    for palette, file in ((DARK, "pixie-dark-color-theme.json"), (LIGHT, "pixie-light-color-theme.json")):
        theme = {
            "$schema": "vscode://schemas/color-theme",
            "name": palette["name"],
            "type": palette["type"],
            "semanticHighlighting": True,
            "colors": workbench(palette),
            "tokenColors": tokens(palette),
            "semanticTokenColors": semantic(palette),
        }
        (OUT / file).write_text(json.dumps(theme, indent=2) + "\n", encoding="utf-8")
        print(f"wrote {file}")
        problems += check(palette)

    if problems:
        print("\nContrast problems:")
        print("\n".join(f"  - {line}" for line in problems))
        sys.exit(1)
    print("contrast OK")


if __name__ == "__main__":
    main()
