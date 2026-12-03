<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="branding/logo/PixieCode-brand/png/logo-stacked-on-dark/pixie-code-logo-stacked-on-dark-h256.png">
    <img src="branding/logo/PixieCode-brand/png/logo-stacked/pixie-code-logo-stacked-h256.png" alt="Pixie Code" height="200">
  </picture>
</p>

<p align="center"><b>The code editor with a soul.</b><br>
Everything you love about VS Code, with a little companion who looks after you while you code.</p>

---

Pixie Code is a free, open-source code editor built on [VS Code](https://github.com/microsoft/vscode) through [VSCodium](https://github.com/VSCodium/vscodium). It is named after Pixie, the dog who keeps its author company while coding.

- **Still VS Code.** Same editor, same layout, same shortcuts and the same extension API. Pixie's extras are optional and can be turned off.
- **Open VSX.** Extensions install from [open-vsx.org](https://open-vsx.org), the open extension registry.
- **Private.** Microsoft's telemetry is removed, as in VSCodium.
- **English and Spanish** first, with more languages over time.

## Status

Early development (v0.1). No public release yet. What is in so far:

- **Pixie**, an animated companion in the corner of the editor. She naps when you stop typing and cheers when you save. On by default, one click to hide.
- **Walk Mode**: friendly reminders to drink water and take breaks, plus your own timers. Off by default.
- **Pixie AI**: chat about your code, find bugs, write tests and let Pixie edit files, always with your approval. Works with your Claude API key, your Claude Code account, Gemini or any OpenAI-compatible model. It does not get in the way of other AI extensions.
- **Servers**: save your servers and connect over SSH with one click, browse and edit their files, upload and download. Like Termius, inside the editor.
- **API**: test your APIs like with Bruno. Requests are files in your project, so they go to git with your code.
- **English and Spanish**, switchable from the gear menu.
- Pixie Dark and Pixie Light themes, colorful file icons, and a Pixie welcome page.

## Building

See [pixie/README.md](pixie/README.md) for how Pixie Code is put together and how to build it. VSCodium's full build guide is at [github.com/VSCodium/vscodium](https://github.com/VSCodium/vscodium/blob/master/docs/howto-build.md).

## License and trademarks

The source code is under the [MIT License](LICENSE), like VS Code and VSCodium.

The **Pixie Code** name and the Pixie logos are not covered by the MIT License. You may not use them for a distribution of your own without permission. See [TRADEMARKS.md](TRADEMARKS.md).

Visual Studio Code is a trademark of Microsoft Corporation. Pixie Code is not affiliated with or endorsed by Microsoft or the VSCodium project.
