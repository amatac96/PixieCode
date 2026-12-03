#!/usr/bin/env bash

set -ex

UNAME_ARCH=$( uname -m )

if [[ "${UNAME_ARCH}" == "x86_64" ]]; then
  GH_ARCH="amd64"
elif [[ "${UNAME_ARCH}" == "aarch64" || "${UNAME_ARCH}" == "arm64" ]]; then
  GH_ARCH="arm64"
else
  echo "Cannot install GH on ${UNAME_ARCH}"
  exit 1
fi


for i in {1..5}; do
  # Pixie Code: read the latest tag from the releases page redirect, which has no
  # API rate limit (shared CI runners often hit the anonymous API limit)
  TAG=$( curl -sI "https://github.com/cli/cli/releases/latest" 2>/dev/null | grep -i '^location:' | sed -E 's#.*/tag/([^[:space:]]+).*#\1#' | tr -d '\r' )

  if [[ -z "${TAG}" || "${TAG}" == "null" ]]; then
    AUTH=()
    if [[ -n "${GITHUB_TOKEN}" ]]; then
      AUTH=( -H "Authorization: Bearer ${GITHUB_TOKEN}" )
    fi
    TAG=$( curl --retry 12 --retry-delay 30 "${AUTH[@]}" "https://api.github.com/repos/cli/cli/releases/latest" 2>/dev/null | jq --raw-output '.tag_name' )
  fi

  if [[ -n "${TAG}" && "${TAG}" != "null" ]]; then
    break
  fi

  if [[ $i == 5 ]]; then
    echo "GH install failed too many times" >&2
    exit 1
  fi

  echo "GH install failed $i, trying again..."

  sleep $(( 15 * (i + 1)))
done

VERSION="${TAG#v}"

curl --retry 12 --retry-delay 120 -sSL "https://github.com/cli/cli/releases/download/${TAG}/gh_${VERSION}_linux_${GH_ARCH}.tar.gz" -o "gh_${VERSION}_linux_${GH_ARCH}.tar.gz"

tar xf "gh_${VERSION}_linux_${GH_ARCH}.tar.gz"

cp "gh_${VERSION}_linux_${GH_ARCH}/bin/gh" /usr/local/bin/

gh --version
