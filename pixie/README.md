# How Pixie Code is built

Pixie Code is VSCodium's build scripts plus a thin Pixie layer on top. The build downloads the VS Code source for the version in [`upstream/stable.json`](../upstream/stable.json), VSCodium patches it (no telemetry, no Microsoft branding, Open VSX), and then Pixie adds its own branding and features.

```
VS Code source  →  VSCodium patches  →  Pixie layer (this folder)  →  build  →  installers
```

All Pixie changes live in this folder whenever possible. VSCodium's own files are edited as little as possible, so merging a new VSCodium version stays easy.

## Pixie features

| Feature | Where the code is |
|---|---|
| Mascot: Pixie in the editor corner (on by default, gear menu > Pixie to hide) | `overlay/src/vs/workbench/contrib/pixie/browser/pixieMascot.ts` |
| Walk Mode: water, break and custom reminders (off by default) | `overlay/src/vs/workbench/contrib/pixie/browser/pixieWalkMode.ts` |
| Gear menu > Language (English / Español) and gear menu > Pixie | `overlay/src/vs/workbench/contrib/pixie/browser/pixie.contribution.ts` |
| Pixie's own English and Spanish texts | `overlay/src/vs/workbench/contrib/pixie/common/pixieStrings.ts` |
| Pixie AI: chat, code actions, file edits and commands with approval; Claude API key, Claude Code or OpenAI-compatible | `overlay/extensions/pixie-ai/` (built-in extension, plain JavaScript) |
| "Meet Pixie" walkthrough on the Welcome page | `overlay/extensions/pixie-ai/package.json` (`walkthroughs`) |
| Help > About with logo and contacts | `overlay/src/vs/workbench/browser/parts/dialogs/pixieAbout.ts` |
| Themes Pixie Dark and Pixie Light | `overlay/extensions/theme-pixie/` |

## What is in this folder

| Path | What it is |
|---|---|
| `product.json` | Product identity: name, app ids, data folder, update server. Merged over VS Code's `product.json`. |
| `prepare_pixie.sh` | The Pixie build step. `prepare_vscode.sh` runs it last, inside `vscode/`. |
| `overlay/` | Files copied over the VS Code source: icons, installer images, workbench code and media, built-in extensions. |
| `builtin-extensions.json` | Extensions bundled with Pixie Code: vscode-icons (default file icons) and the Spanish language pack. See below. |
| `build-local.sh` | Quick local Windows build. |
| `tools/build_branding.py` | Generates every image in `overlay/` from the brand kit in `branding/logo/PixieCode-brand/`. |
| `tools/build_themes.py` | Generates both color themes from two small palettes and checks text contrast. |
| `tools/rebrand_language_pack.py` | Puts "Pixie Code" in place of "VS Code" in a language pack's translations, at build time. |

Generated files in `overlay/` are committed, so a build does not need Pillow.

### Bundled extensions

Each entry in `builtin-extensions.json` is checked against its `sha256` by the build. Most are downloaded from their GitHub release. An entry with `download` is fetched from that URL (Open VSX) by `prepare_pixie.sh`; with `rebrandTranslations`, its translations are rewritten by `tools/rebrand_language_pack.py` after the original file's checksum is verified. To update one, change `version`, `sha256` (and `download`) together.

The Spanish language pack is Microsoft's (`MS-CEINTL.vscode-language-pack-es`). Open VSX has 1.131; strings VS Code added after that show in English until a newer pack is published.

## Patches to VS Code

Changes to existing VS Code files are patches in [`patches/user/`](../patches/user/), applied after VSCodium's own patches:

| Patch | What it does |
|---|---|
| `pixie-default-theme.patch` | Default theme "Dark (Pixie Code)" (VS Code's classic `Visual Studio Dark`) and default file icons `vscode-icons`. |
| `pixie-workbench.patch` | Loads Pixie's workbench features (`contrib/pixie`). Written by hand: VSCodium also changes that file. |
| `pixie-welcome.patch` | Welcome page: slogan, logo watermark (`pixieWatermark.css`), Spanish texts for the news section, news file read from the `main` branch. Written by hand. |
| `pixie-about-dialog.patch` | Help > About uses Pixie's graphical dialog instead of the native text box. |
| `pixie-builtin-language-packs.patch` | Lets language packs bundled with the app work (VS Code only registers packs installed from the marketplace). |

To change a patch made with `git diff`: edit the file inside `vscode/` after a build, then `cd vscode && git diff -- <files> > ../patches/user/<name>.patch`. For the hand-written ones, diff against a copy of the file taken before your edit, so VSCodium's changes stay out of the patch. Keep patches with LF line endings.

## Changes made to VSCodium files

Keep this list current. These are the places to check when a VSCodium merge conflicts.

| File | Change |
|---|---|
| `utils.sh` | Default names (`PixieCode`, `pixiecode`, repo paths); `APP_DISPLAY_NAME` ("Pixie Code") for text users see; `VERSIONS_REPOSITORY`. |
| `dev/build.sh` | Same names for local builds. |
| `prepare_vscode.sh` | One line at the end that runs `pixie/prepare_pixie.sh`. |
| `build_cli.sh` | Update and download endpoints point at Pixie Code's repositories. |
| `announcements-extra.json` | Emptied (it held VSCodium's announcements). |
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

One-time setup, besides Git, Node and Visual Studio Build Tools with C++ **and its "Spectre-mitigated libraries" component** (`Microsoft.VisualStudio.Component.VC.Runtimes.x86.x64.Spectre`):

```bash
winget install --id jqlang.jq -e
winget install --id Python.Python.3.11 -e   # the VS Code build expects 3.11
```

Node must match [`.nvmrc`](../.nvmrc).

Quick build (desktop app only, no CLI, no remote server, updates off):

```bash
./pixie/build-local.sh        # first build: downloads the VS Code source
./pixie/build-local.sh -s     # rebuild, reusing the downloaded source
./pixie/build-local.sh -s -p  # also build the Windows installers
```

The app is in `VSCode-win32-x64/`; start it with `VSCode-win32-x64/Pixie Code.exe`. With `-p`, the installers are in `assets/`: `PixieCodeUserSetup-x64-<version>.exe` (installs for the current user, no admin) and `PixieCodeSetup-x64-<version>.exe` (all users). The local script skips the `.zip` (needs 7-Zip) and the `.msi` (needs WiX).

Close Pixie Code before rebuilding: the build replaces `VSCode-win32-x64/`. Only run one build at a time.

The full build (`./dev/build.sh`) also builds the CLI (needs Rust) and the remote server. See [docs/howto-build.md](../docs/howto-build.md).

## Getting updates from VSCodium

```bash
git fetch vscodium
git merge vscodium/master
```

Resolve conflicts with the tables above in mind, then rebuild.
