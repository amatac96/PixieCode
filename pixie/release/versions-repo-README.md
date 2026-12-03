# Pixie Code versions

This repository tells Pixie Code which version is the latest, so the editor can offer updates.
It is written by the release workflow of [amatac96/PixieCode](https://github.com/amatac96/PixieCode) (`update_version.sh`); do not edit it by hand.

```
stable/
  win32/x64/user/latest.json      Windows, installer for the current user
  win32/x64/system/latest.json    Windows, installer for all users
  win32/x64/archive/latest.json   Windows, .zip
  darwin/arm64/latest.json        macOS Apple silicon
  darwin/x64/latest.json          macOS Intel
  linux/x64/latest.json           Linux
```

Each `latest.json` holds the release name, the download URL, the commit and the file's SHA-1 and SHA-256.
This repository must be public: Pixie Code reads it without signing in.
