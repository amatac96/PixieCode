<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="branding/logo/PixieCode-brand/png/logo-stacked-on-dark/pixie-code-logo-stacked-on-dark-h256.png">
    <img src="branding/logo/PixieCode-brand/png/logo-stacked/pixie-code-logo-stacked-h256.png" alt="Pixie Code" height="200">
  </picture>
</p>

<p align="center"><b>Pixie, your loyal code companion.</b><br>
Everything you love about VS Code, with a little dog who looks after you while you code.</p>

<p align="center">
  <a href="https://github.com/amatac96/PixieCode/releases/latest"><b>Download</b></a> ·
  <a href="#features">Features</a> ·
  <a href="#community">Community</a> ·
  <a href="pixie/README.md">Build from source</a>
</p>

---

Pixie Code is a free, open source code editor built on [VS Code](https://github.com/microsoft/vscode) through [VSCodium](https://github.com/VSCodium/vscodium). It is named after Pixie, the shih tzu who keeps its author company while coding.

- **Still VS Code.** Same editor, layout, shortcuts, terminal, Git and debugger. Pixie's extras are optional and can be turned off.
- **Free and private.** No account, no subscription, and Microsoft's telemetry is removed, as in VSCodium.
- **English and Spanish**, switchable from the gear menu, with more languages over time.

> **Beta.** Pixie Code is new. Expect rough edges, and please [tell us](#community) what you find.

## Download

Get the latest version from **[Releases](https://github.com/amatac96/PixieCode/releases/latest)**:

| System | Get |
|---|---|
| **Windows** 10 and 11 (x64) | `PixieCodeUserSetup-x64-….exe` (installer), or the `.zip` |
| **macOS** | `PixieCode.arm64.….dmg` (Apple Silicon) or `PixieCode.x64.….dmg` (Intel) |
| **Linux** (x64) | `.deb` (Debian, Ubuntu), `.rpm` (Fedora, RHEL, openSUSE), AppImage or `.tar.gz` |

Pixie Code updates itself on Windows and macOS, and you can check any time from **gear menu > Check for Updates...**.

**First launch of a beta build.** Beta builds may not be code signed yet, so your system can warn you once:

- **Windows:** on "Windows protected your PC", click **More info**, then **Run anyway**.
- **macOS:** open the app once, then go to **System Settings > Privacy & Security** and click **Open Anyway**.
- **Linux:** nothing to do. For the AppImage, make it executable first (`chmod +x`).

**Uninstalling.** Use the system's usual uninstall. On Windows it asks whether to delete your settings and extensions too. To remove every trace (install, settings, extensions, caches, shortcuts and registry entries), download [PixieCode-clean-windows.ps1](https://github.com/amatac96/PixieCode/releases/latest/download/PixieCode-clean-windows.ps1) and run it in PowerShell:

```
powershell -ExecutionPolicy Bypass -File PixieCode-clean-windows.ps1
```

It lists what it finds and deletes only after you confirm. It never touches Visual Studio Code.

## Features

<p align="center">
  <img src="branding/readme/pixie-pixel-art.png" alt="Pixie in pixel art: running, jumping, catching the ball, giving her paw, eating a treat and napping" width="720">
</p>

- 🐶 **Pixie**, your companion in the corner of the editor. She naps when you stop typing, cheers when you save and says something nice now and then. **Click her to play**: throw the ball, give her a treat, ask for a trick or let her take a nap, and she turns into pixel art to play along the bottom of the editor. On by default, one click to hide.
- 🚶 **Walk Mode**: friendly reminders to drink water and take breaks, plus your own timers. Off by default.
- 🤖 **Pixie AI**: chat about your code, find bugs, write tests and let Pixie edit files, always with your approval. Works with your Claude API key, your Claude Code account, Gemini or any OpenAI-compatible model. It does not get in the way of other AI extensions.
- 🖥️ **Servers**: save your servers and connect over SSH with one click, browse and edit their files, upload and download. Like Termius, inside the editor.
- 🔌 **API**: test your APIs like with Bruno. Requests are plain files in your project, so they go to Git with your code.
- 🎨 VS Code's classic dark theme by default, plus Pixie Dark and Pixie Light, colorful file icons and a Pixie welcome page.

### Extensions

Extensions install from [Open VSX](https://open-vsx.org), the open extension registry used by VSCodium and other VS Code-based editors. Most popular extensions are there. A few are only licensed for Microsoft's own VS Code and are not available, for example GitHub Copilot, Pylance, C# Dev Kit and the Remote Development pack. Open source alternatives exist for most of them (for example basedpyright for Python).

## Community

Questions, ideas or feedback are very welcome:

- **Bugs and feature requests:** [open an issue](https://github.com/amatac96/PixieCode/issues).
- **Discord:** write to **amatacx** for questions, suggestions or just to say hi.
- **GitHub:** [@amatac96](https://github.com/amatac96).

Pull requests are welcome too. See [CONTRIBUTING.md](CONTRIBUTING.md) and [pixie/README.md](pixie/README.md) for how Pixie Code is put together and how to build it.

## License and trademarks

The source code is under the [MIT License](LICENSE), like VS Code and VSCodium.

The **Pixie Code** name and the Pixie logos are not covered by the MIT License. You may not use them for a distribution of your own without permission. See [TRADEMARKS.md](TRADEMARKS.md).

Visual Studio Code is a trademark of Microsoft Corporation. Pixie Code is not affiliated with or endorsed by Microsoft or the VSCodium project.
