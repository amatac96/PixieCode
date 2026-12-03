#!/usr/bin/env python3
"""Puts the Pixie Code name in a VS Code language pack.

Microsoft's language packs translate "Visual Studio Code" and "VS Code" literally,
so the Spanish UI would say "Introducción a VS Code". This rewrites a downloaded
language pack VSIX so its translations say "Pixie Code" instead.

    python rebrand_language_pack.py <in.vsix> <expected sha256> <out.vsix>

Checks the downloaded file against the expected sha256 first, then prints the
sha256 of the rewritten file (the build verifies that one).
"""

import hashlib
import sys
import zipfile

REPLACEMENTS = [
    ("Visual Studio Code", "Pixie Code"),
    ("VS Code", "Pixie Code"),
]


def main() -> int:
    source, expected, target = sys.argv[1:4]

    with open(source, "rb") as f:
        actual = hashlib.sha256(f.read()).hexdigest()
    if actual != expected:
        print(f"checksum mismatch for {source}: expected {expected}, got {actual}", file=sys.stderr)
        return 1

    with zipfile.ZipFile(source) as zin, zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as zout:
        for item in zin.infolist():
            data = zin.read(item.filename)
            if item.filename.startswith("extension/translations/") and item.filename.endswith(".json"):
                text = data.decode("utf-8")
                for old, new in REPLACEMENTS:
                    text = text.replace(old, new)
                data = text.encode("utf-8")
            zout.writestr(item, data)

    with open(target, "rb") as f:
        print(hashlib.sha256(f.read()).hexdigest())
    return 0


if __name__ == "__main__":
    sys.exit(main())
