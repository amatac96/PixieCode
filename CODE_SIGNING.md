# Code signing policy

Pixie Code has applied to the [SignPath Foundation](https://signpath.org) for free code signing of its Windows releases. Until the application is approved, Windows builds are published unsigned (see "Opening a beta build" in the release notes).

Once approved: free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org).

## What gets signed

Only the Windows installers and the portable `.zip` built from this repository by the `Build - Windows` workflow on GitHub Actions ([`.github/workflows/build-windows.yml`](.github/workflows/build-windows.yml)). Nothing is built or signed by hand: every signed file comes from the source code at the release's tag.

## Team roles

| Role | Members |
|---|---|
| Committers and reviewers | [@amatac96](https://github.com/amatac96) |
| Approvers (approve each signing request) | [@amatac96](https://github.com/amatac96) |

Every member uses multi-factor authentication on GitHub and on SignPath. Changes from other contributors arrive as pull requests and are reviewed by a committer before they are merged.

## Privacy policy

This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it, except for the update and announcement checks below, which only download public files from GitHub and can be turned off:

- **Updates:** Pixie Code checks [PixieCode-versions](https://github.com/amatac96/PixieCode-versions) on GitHub for a newer version. This can be turned off with the `update.mode` setting.
- **Announcements:** the Welcome page reads [`announcements-extra.json`](announcements-extra.json) from this repository on GitHub. This can be turned off with the `workbench.welcomePage.extraAnnouncements` setting.
- **Extensions:** searching and installing extensions contacts [Open VSX](https://open-vsx.org), only when the user does so.
- **Pixie AI:** sends the user's messages and the code they choose to the AI provider the user connects (Anthropic, Google, OpenAI or another OpenAI-compatible service), only when the user uses Pixie AI.
- **Servers and Test API:** connect only to the servers and URLs the user enters.

Microsoft's telemetry is removed, as in VSCodium. Pixie Code has no telemetry of its own.
