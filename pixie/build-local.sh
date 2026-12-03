#!/usr/bin/env bash
#
# Quick local build of Pixie Code, to try it on this machine.
#
# Builds only the desktop app: no CLI (needs Rust), no remote server,
# installers only with -p. Run from the repository root in Git Bash:
#
#   ./pixie/build-local.sh        first build (downloads the VS Code source)
#   ./pixie/build-local.sh -s     rebuild, reusing the downloaded source
#   ./pixie/build-local.sh -s -p  also build the Windows installers (assets/)
#
# The app ends up in VSCode-<platform>-<arch>/ (on Windows: "Pixie Code.exe").

set -e

cd "$( dirname "${BASH_SOURCE[0]}" )/.."

export SHOULD_BUILD_CLI="no"
export SHOULD_BUILD_REH="no"
export SHOULD_BUILD_REH_WEB="no"
export DISABLE_UPDATE="yes"

# With -p, build the Inno Setup installers (user and system) only: the .zip needs
# 7-Zip and the .msi needs WiX, which a local Windows setup usually lacks.
export SHOULD_BUILD_ZIP="${SHOULD_BUILD_ZIP:-no}"
export SHOULD_BUILD_MSI="${SHOULD_BUILD_MSI:-no}"
export SHOULD_BUILD_MSI_NOUP="${SHOULD_BUILD_MSI_NOUP:-no}"

# jq installed with winget is not on PATH until the shell restarts.
if ! command -v jq &> /dev/null && [[ -n "${LOCALAPPDATA}" ]]; then
  for dir in "$( cygpath -u "${LOCALAPPDATA}" )"/Microsoft/WinGet/Packages/jqlang.jq_*; do
    [[ -x "${dir}/jq.exe" ]] && export PATH="${dir}:${PATH}" && break
  done
fi

# The VS Code build expects Python 3.11 (node-gyp).
if [[ -z "${PYTHON}" ]] && command -v py &> /dev/null && py -3.11 --version &> /dev/null; then
  PYTHON="$( py -3.11 -c 'import sys; print(sys.executable)' )"
  export PYTHON
  export npm_config_python="${PYTHON}"
fi

./dev/build.sh "$@"
