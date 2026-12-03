**Pixie Code @@VERSION@@** (beta) · based on VS Code [@@MS_TAG@@](@@MS_URL@@)

@@RELEASE_NOTES@@

## Downloads

| | Download |
|---|---|
| **Windows** (recommended) | [@@APP_NAME@@UserSetup-x64-@@VERSION@@.exe](https://github.com/@@ASSETS_REPOSITORY@@/releases/download/@@VERSION@@@@QUALITY@@/@@APP_NAME@@UserSetup-x64-@@VERSION@@@@QUALITY@@.exe) |
| Windows, for all users | [@@APP_NAME@@Setup-x64-@@VERSION@@.exe](https://github.com/@@ASSETS_REPOSITORY@@/releases/download/@@VERSION@@@@QUALITY@@/@@APP_NAME@@Setup-x64-@@VERSION@@@@QUALITY@@.exe) |
| Windows, portable .zip | [@@APP_NAME@@-win32-x64-@@VERSION@@.zip](https://github.com/@@ASSETS_REPOSITORY@@/releases/download/@@VERSION@@@@QUALITY@@/@@APP_NAME@@-win32-x64-@@VERSION@@@@QUALITY@@.zip) |
| **macOS, Apple Silicon** (M1 and later) | [@@APP_NAME@@.arm64.@@VERSION@@.dmg](https://github.com/@@ASSETS_REPOSITORY@@/releases/download/@@VERSION@@@@QUALITY@@/@@APP_NAME@@.arm64.@@VERSION@@@@QUALITY@@.dmg) · [.zip](https://github.com/@@ASSETS_REPOSITORY@@/releases/download/@@VERSION@@@@QUALITY@@/@@APP_NAME@@-darwin-arm64-@@VERSION@@@@QUALITY@@.zip) |
| macOS, Intel | [@@APP_NAME@@.x64.@@VERSION@@.dmg](https://github.com/@@ASSETS_REPOSITORY@@/releases/download/@@VERSION@@@@QUALITY@@/@@APP_NAME@@.x64.@@VERSION@@@@QUALITY@@.dmg) · [.zip](https://github.com/@@ASSETS_REPOSITORY@@/releases/download/@@VERSION@@@@QUALITY@@/@@APP_NAME@@-darwin-x64-@@VERSION@@@@QUALITY@@.zip) |
| **Linux**, Debian / Ubuntu | [@@BINARY_NAME@@_@@VERSION@@_amd64.deb](https://github.com/@@ASSETS_REPOSITORY@@/releases/download/@@VERSION@@@@QUALITY@@/@@BINARY_NAME@@_@@VERSION@@_amd64.deb) |
| Linux, Fedora / RHEL / openSUSE | [@@BINARY_NAME@@-@@VERSION@@-el8.x86_64.rpm](https://github.com/@@ASSETS_REPOSITORY@@/releases/download/@@VERSION@@@@QUALITY@@/@@BINARY_NAME@@-@@VERSION@@-el8.x86_64.rpm) |
| Linux, any distribution | [AppImage](https://github.com/@@ASSETS_REPOSITORY@@/releases/download/@@VERSION@@@@QUALITY@@/@@APP_NAME_QUALITY@@-@@VERSION@@-anylinux-x86_64.AppImage) · [.tar.gz](https://github.com/@@ASSETS_REPOSITORY@@/releases/download/@@VERSION@@@@QUALITY@@/@@APP_NAME@@-linux-x64-@@VERSION@@@@QUALITY@@.tar.gz) |

Each file has a `.sha256` checksum next to it.

## Opening a beta build

Beta builds may not be code signed yet, so your system can warn you the first time:

- **Windows:** on "Windows protected your PC", click **More info**, then **Run anyway**.
- **macOS:** open the app once, then go to **System Settings > Privacy & Security** and click **Open Anyway**.
- **Linux:** nothing to do. For the AppImage, make it executable first (`chmod +x`).

**Removing Pixie Code completely on Windows:** [PixieCode-clean-windows.ps1](https://github.com/@@ASSETS_REPOSITORY@@/releases/download/@@VERSION@@@@QUALITY@@/PixieCode-clean-windows.ps1) removes the install, settings, extensions and registry entries, after asking. It never touches Visual Studio Code.

Found a bug or have an idea? [Open an issue](https://github.com/@@ASSETS_REPOSITORY@@/issues) or write to **amatacx** on Discord.
