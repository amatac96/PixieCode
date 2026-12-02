# How Pixie Code is built

Pixie Code is VSCodium's build scripts plus a thin Pixie layer on top. The build downloads the VS Code source for the version in [`upstream/stable.json`](../upstream/stable.json), VSCodium patches it (no telemetry, no Microsoft branding, Open VSX), and then Pixie adds its own branding.

```
VS Code source  →  VSCodium patches  →  Pixie layer (this folder)  →  build  →  installers
```

All Pixie changes live in this folder whenever possible. VSCodium's own files are edited as little as possible, so merging a new VSCodium version stays easy.

## What is in this folder

| Path | What it is |
|---|---|
| `product.json` | Product identity: name, app ids, data folder, update server. Merged over VS Code's `product.json`. |
| `prepare_pixie.sh` | The Pixie build step. `prepare_vscode.sh` runs it last, inside `vscode/`. |
| `overlay/` | Files copied over the VS Code source: icons, installer images, workbench SVGs, built-in extensions. |
| `overlay/extensions/theme-pixie/` | The Pixie Dark and Pixie Light color themes. |
| `builtin-extensions.json` | Extensions bundled with Pixie Code (vscode-icons, the default file icons). Downloaded from their GitHub release at build time and checked against `sha256`. To update one, change `version` and `sha256` together. |
| `tools/build_branding.py` | Generates every image in `overlay/` from the brand kit in `branding/logo/PixieCode-brand/`. |
| `tools/build_themes.py` | Generates both color themes from two small palettes and checks text contrast. |

Generated files in `overlay/` are committed, so a build does not need Python.

Changes to existing VS Code files are patches in [`patches/user/`](../patches/user/), applied after VSCodium's own patches:

| Patch | What it does |
|---|---|
| `pixie-default-theme.patch` | Default theme "Dark (Pixie Code)" (VS Code's classic `Visual Studio Dark`) and default file icons `vscode-icons`. Pixie Dark and Pixie Light stay available as options. |
| `pixie-welcome-watermark.patch` | Loads `overlay/.../welcomeGettingStarted/browser/media/pixieWatermark.css`: the Pixie Code logo watermark in the bottom right corner of the Welcome page. Written by hand (one line) because VSCodium also changes that file. |
| `pixie-about-dialog.patch` | Help > About uses Pixie's graphical dialog (`overlay/src/vs/workbench/browser/parts/dialogs/pixieAbout.ts`) instead of the native text box. |

To change a patch: edit the file inside `vscode/` after a build, then `cd vscode && git diff -- <files> > ../patches/user/<name>.patch`.

## Changes made to VSCodium files

Keep this list current. These are the places to check when a VSCodium merge conflicts.

| File | Change |
|---|---|
| `utils.sh` | Default names (`PixieCode`, `pixiecode`, repo paths); `APP_DISPLAY_NAME` ("Pixie Code") for text users see; `VERSIONS_REPOSITORY`. |
| `dev/build.sh` | Same names for local builds. |
| `prepare_vscode.sh` | One line at the end that runs `pixie/prepare_pixie.sh`. |
| `build_cli.sh` | Update and download endpoints point at Pixie Code's repositories. |
| `LICENSE` | Pixie Code copyright line added. |
| `README.md` | Replaced. |
| `.github/`, `FUNDING.json` | Removed. VSCodium's workflows would run on every pull request and use the private repo's Actions minutes. Pixie Code gets its own workflows when the repo goes public. |

## Names

| Where | Value |
|---|---|
| Shown to users | Pixie Code |
| Executable, CLI command | `pixiecode` |
| User data folder | `~/.pixiecode` |
| File names of installers | `PixieCode…` |
| macOS bundle id | `com.pixiecode.PixieCode` |

The Windows app ids in `product.json` are Pixie Code's own GUIDs. **Never change them after the first public release**: Windows uses them to recognise an installed copy when updating.

## Changing the logo or the colors

1. Replace the files in `branding/logo/PixieCode-brand/` (same file names).
2. Run `python pixie/tools/build_branding.py`.
3. For colors, edit the `DARK` / `LIGHT` palettes in `pixie/tools/build_themes.py` and run it.

Both scripts need Python 3.9+ and Pillow (`pip install pillow`).

## Building on Windows

Run all commands in **Git Bash**.

One-time setup (besides Git, Node and Visual Studio Build Tools with C++):

```bash
winget install --id jqlang.jq -e
winget install --id 7zip.7zip -e
winget install --id Rustlang.Rustup -e
winget install --id Python.Python.3.11 -e   # the VS Code build expects 3.11
```

Node must match [`.nvmrc`](../.nvmrc).

Build:

```bash
./dev/build.sh
```

The first build downloads the VS Code source and its dependencies and takes a long time. The result is in `VSCode-win32-x64/`; start it with `VSCode-win32-x64/Pixie Code.exe` (the file is named after `nameShort`).

Useful flags (see [docs/howto-build.md](../docs/howto-build.md)):

- `-s` reuse the already downloaded source,
- `-o` only prepare the source, do not compile,
- `-p` also build the installers.

## Getting updates from VSCodium

```bash
git fetch vscodium
git merge vscodium/master
```

Resolve conflicts with the table above in mind, then rebuild.
