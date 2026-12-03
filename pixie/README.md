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
| Games with Pixie in pixel art: click Pixie for pet, ball, treat, trick, nap (sprites drawn in `tools/pixie_sprites.py`, which writes `pixieSprites.ts`) | `overlay/src/vs/workbench/contrib/pixie/browser/pixiePlay.ts` |
| Walk Mode: water, break and custom reminders (off by default) | `overlay/src/vs/workbench/contrib/pixie/browser/pixieWalkMode.ts` |
| Check for Updates in the gear menu, also when updates are off | `overlay/src/vs/workbench/contrib/pixie/browser/pixieUpdates.ts` |
| Gear menu > Language (English / Español) and gear menu > Pixie | `overlay/src/vs/workbench/contrib/pixie/browser/pixie.contribution.ts` |
| Pixie's own English and Spanish texts | `overlay/src/vs/workbench/contrib/pixie/common/pixieStrings.ts` |
| Pixie AI: chat in the secondary side bar (button in the editor title bar), code actions, file edits and commands with approval; Claude API key, Claude Code, Gemini or OpenAI-compatible | `overlay/extensions/pixie-ai/` (built-in extension, plain JavaScript) |
| Servers: saved SSH servers in the activity bar, connect in a terminal, browse and edit remote files, upload and download (OpenSSH `ssh`/`scp`) | `overlay/extensions/pixie-servers/` |
| API: an API client like Bruno; requests are `api/**/*.request.json` files in the project, environments `api/environments/*.env.json` | `overlay/extensions/pixie-api/` |
| Pixie's encouragement while typing, bigger Pixie AI button | `pixieMascot.ts`, `contrib/pixie/browser/media/pixie.css` |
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
| `pixie-installer.patch` | Windows installer: no "folder already exists" question, the uninstaller removes run-time caches and asks whether to delete settings and extensions too (No by default), and a "Start fresh" option when an earlier install left data. |

To change a patch made with `git diff`: edit the file inside `vscode/` after a build, then `cd vscode && git diff -- <files> > ../patches/user/<name>.patch`. For the hand-written ones, diff against a copy of the file taken before your edit, so VSCodium's changes stay out of the patch. Keep patches with LF line endings.

## Changes made to VSCodium files

Keep this list current. These are the places to check when a VSCodium merge conflicts.

| File | Change |
|---|---|
| `utils.sh` | Default names (`PixieCode`, `pixiecode`, repo paths); `APP_DISPLAY_NAME` ("Pixie Code") for text users see; `VERSIONS_REPOSITORY`. |
| `dev/build.sh` | Same names for local builds. |
| `prepare_vscode.sh` | One line at the end that runs `pixie/prepare_pixie.sh`. |
| `build_cli.sh` | Update and download endpoints point at Pixie Code's repositories. |
| `.github/workflows/` | VSCodium's publish workflows, reduced to Pixie Code's builds (see "Publishing a release"). |
| `check_tags.sh`, `build/*/check_tags.sh` | The first release works with no previous release; CLI and remote host checks are skipped when they are not built. |
| `build/osx/prepare_assets.sh` | Without an Apple certificate: ad hoc signature and an unsigned .dmg. |
| `release.sh`, `release_notes.md` | Release title and notes for Pixie Code. |
| `src/stable/resources/linux/` | Pixie icon, keywords and AppStream description. |
| `announcements-extra.json` | Emptied (it held VSCodium's announcements). |
| `CODE_OF_CONDUCT.md`, `CONTRIBUTING.md` | Rewritten for Pixie Code. |
| Removed | `docs/`, `icons/` (VSCodium's icon tooling; `pixie/tools/build_branding.py` replaces it), everything Insiders (`src/insider`, `patches/insider`, `upstream/insider.json`, `stores/snapcraft/insider`), `stores/winget`, VSCodium CI helpers (`check_cron_or_pr.sh`, `get_pr.sh`, `upload_sourcemaps.sh`, `justfile`) and VSCodium's disabled patches (`*.patch.no`; `00-update-disable.patch.yet` stays, it is applied when updates are off). When a VSCodium merge reports one of these as "modified upstream, deleted here", delete it again. |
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

The full build (`./dev/build.sh`) also builds the CLI (needs Rust) and the remote server. See VSCodium's [build guide](https://github.com/VSCodium/vscodium/blob/master/docs/howto-build.md).

## Releases and updates

Pixie Code checks for updates on its own and also from **gear menu > Check for Updates...** (and Help > Check for Updates...). In builds with updates off (local builds from `build-local.sh`, or `update.mode` set to `none`), Pixie's own entry (`contrib/pixie/browser/pixieUpdates.ts`) takes its place: it reads the same `latest.json`, says whether a newer version exists and opens the releases page to download it.

How it works: the app reads `latest.json` from `updateUrl` in `product.json` (`https://raw.githubusercontent.com/amatac96/PixieCode-versions/refs/heads/main`) and downloads the installer from `downloadUrl` (the releases of `amatac96/PixieCode`). `update_version.sh` writes those files when a release is published.

### Publishing a release

The workflows in `.github/workflows/` build and publish everything on GitHub Actions (free and unlimited for public repositories):

| Workflow | What it does |
|---|---|
| `release.yml` | Run by hand: **Actions > Release > Run workflow**. Creates the release with the source code, then starts the three builds below. |
| `build-windows.yml` | x64 user installer, system installer and .zip. |
| `build-macos.yml` | Apple Silicon and Intel .dmg and .zip. |
| `build-linux.yml` | x64 .deb, .rpm, .tar.gz and AppImage. |

The version is VS Code's version plus a build number (for example `1.143.18063`). The VS Code version comes from `upstream/stable.json`. Not built yet: Windows/Linux arm64, the .msi, the `pixiecode` CLI (tunnels), the remote hosts and the snap.

One-time setup:

1. Make `amatac96/PixieCode` **public** (releases must be downloadable without signing in, and Actions minutes are only unlimited for public repositories).
2. Create the **public** repository `amatac96/PixieCode-versions` with a `main` branch. Use [`release/versions-repo-README.md`](release/versions-repo-README.md) as its README.
3. Create a fine-grained personal access token with **Contents: Read and write** on `PixieCode-versions` only. In `PixieCode`, add it as the secret `VERSIONS_REPO_TOKEN` and add the variable `VERSIONS_REPO_READY` = `yes` (Settings > Secrets and variables > Actions). Without them the builds still publish the release, they only skip the update files.

Signing, when available (the builds work without it, unsigned):

- **Windows (SignPath):** secrets `SIGNPATH_API_TOKEN`, `SIGNPATH_ORGANIZATION_ID`, `SIGNPATH_PROJECT_SLUG`, `SIGNPATH_POLICY_SLUG`, and the variable `SIGNPATH_ENABLED` = `yes`.
- **macOS (Apple Developer Program):** secrets `CERTIFICATE_OSX_P12_DATA` (base64 .p12), `CERTIFICATE_OSX_P12_PASSWORD`, `CERTIFICATE_OSX_APPLE_ID`, `CERTIFICATE_OSX_TEAM_ID`, `CERTIFICATE_OSX_APP_PASSWORD`. Without them the app is signed ad hoc, so users open it with **Open Anyway** in Privacy & Security.

The release notes come from [`release_notes.md`](../release_notes.md).

## Removing Pixie Code completely (Windows)

[`tools/clean-windows.ps1`](tools/clean-windows.ps1) removes every trace of Pixie Code for the current user, as if it had never been installed: the install, settings, extensions, caches, shortcuts, registry entries and the PATH entry. It lists what it finds and deletes only after you type `YES` (`SI` in Spanish). It never touches Visual Studio Code. Run it as administrator to also remove a "for all users" install.

```
powershell -ExecutionPolicy Bypass -File pixie/tools/clean-windows.ps1 -ListOnly   # only show
powershell -ExecutionPolicy Bypass -File pixie/tools/clean-windows.ps1             # delete
```

## Website

The website lives in [`website/`](../website/): plain HTML, CSS and JavaScript, no build step. `.github/workflows/website.yml` publishes it on GitHub Pages (free for public repositories) at `https://amatac96.github.io/PixieCode/` whenever `website/` changes on `main`. One-time setup: **Settings > Pages > Build and deployment > Source: GitHub Actions**.

The download buttons read the latest release from the GitHub API and link straight to the right file, with the releases page as the fallback. Pixie's sprites on the page (`website/assets/pixie-sprites.js`) come from the same `tools/pixie_sprites.py` as the app's.

## Getting updates from VSCodium

```bash
git fetch vscodium
git merge vscodium/master
```

Resolve conflicts with the tables above in mind, then rebuild.
