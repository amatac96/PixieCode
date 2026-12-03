# Contributing to Pixie Code

Thanks for wanting to help!

## Reporting a bug or an idea

Open an issue with what you did, what you expected and what happened instead. Include your Pixie Code version (Help > About > Copy) and your operating system.

Problems in VS Code itself (not in Pixie's features) are usually best reported to [VS Code](https://github.com/microsoft/vscode/issues); problems with the build or with removed telemetry to [VSCodium](https://github.com/VSCodium/vscodium/issues).

## Changing the code

1. Read [pixie/README.md](pixie/README.md): it explains how Pixie Code is built and where each feature lives.
2. Keep VS Code's soul: Pixie's extras must be optional and easy to turn off.
3. Every text users see goes in English and Spanish.
4. Keep changes to VSCodium's own files as small as possible, so merging new VSCodium versions stays easy.
5. Build and try your change locally (`./pixie/build-local.sh -s`) before opening a pull request.

By contributing you agree that your contribution is released under the [MIT License](LICENSE). The Pixie Code name and logos are not part of that license; see [TRADEMARKS.md](TRADEMARKS.md).
