#!/usr/bin/env bash
# shellcheck disable=SC1091,SC2154
#
# Pixie Code branding, applied on top of VSCodium.
#
# Sourced by prepare_vscode.sh as its last step, from inside the vscode/
# folder, after VSCodium has applied its own patches. Everything Pixie
# changes lives here or in pixie/, so merging new VSCodium versions stays
# simple: VSCodium's files are touched as little as possible.

PIXIE_DIR="../pixie"

echo "Applying Pixie Code branding"

# {{{ product.json: names, ids, Open VSX, update server
jsonTmp=$( jq -s '.[0] * .[1]' product.json "${PIXIE_DIR}/product.json" )

# extensions bundled with Pixie Code, downloaded from their GitHub releases at build time
jsonTmp=$( jq --slurpfile pixie "${PIXIE_DIR}/builtin-extensions.json" '.builtInExtensions += $pixie[0]' <<< "${jsonTmp}" )

if [[ "${DISABLE_UPDATE}" == "yes" ]]; then
  jsonTmp=$( jq 'del(.updateUrl, .downloadUrl)' <<< "${jsonTmp}" )
fi

echo "${jsonTmp}" > product.json && unset jsonTmp
# }}}

# {{{ icons, installer images, workbench media and built-in extensions
cp -rp "${PIXIE_DIR}/overlay/." .
# }}}

# {{{ names VSCodium already rewrote from "Microsoft" / "Visual Studio Code"
PIXIE_SITE="https://github.com/${GH_REPO_PATH}"

replace 's|"VSCodium"|"Pixie Code"|g' package.json
replace 's|VSCodium|Pixie Code|g' build/lib/electron.ts

setpath "resources/server/manifest" "name" "Pixie Code"
setpath "resources/server/manifest" "short_name" "Pixie Code"

if [[ "${OS_NAME}" == "linux" ]]; then
  for file in resources/linux/code.appdata.xml resources/linux/debian/control.template resources/linux/rpm/code.spec.template; do
    replace "s|https://github.com/VSCodium/vscodium/graphs/contributors|${PIXIE_SITE}/graphs/contributors|g" "${file}"
    replace "s|https://github.com/VSCodium/vscodium#download-install|${PIXIE_SITE}/releases|g" "${file}"
    replace "s|https://(www\.)?vscodium.com/img/vscodium.png|https://raw.githubusercontent.com/${GH_REPO_PATH}/main/branding/logo/PixieCode-brand/png/logo-horizontal/pixie-code-logo-horizontal-h512.png|g" "${file}"
    replace "s|VSCodium is a community-driven, freely-licensed binary distribution of Microsoft's editor VS Code.|Pixie Code is a free, open-source code editor built on VS Code, with a little companion named Pixie.|" "${file}"
    replace "s|https://www.vscodium.com|${PIXIE_SITE}|g" "${file}"
    replace "s|https://vscodium.com|${PIXIE_SITE}|g" "${file}"
    replace "s|VSCodium Team|Pixie Code Team|g" "${file}"
    replace "s|VSCodium|Pixie Code|g" "${file}"
  done

  replace "s|codium|${BINARY_NAME}|g" resources/linux/debian/postinst.template

  for file in resources/linux/code.desktop resources/linux/code-url-handler.desktop; do
    replace "s|^Keywords=.*|Keywords=pixie;pixiecode;vscode;code;|" "${file}"
  done
elif [[ "${OS_NAME}" == "windows" ]]; then
  replace "s|https://vscodium.com|${PIXIE_SITE}|g" build/win32/code.iss
  replace "s|VSCodium|Pixie Code|g" build/win32/code.iss
fi
# }}}
