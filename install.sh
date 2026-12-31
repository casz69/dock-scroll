#!/usr/bin/env bash
# Builds the package for extensions.gnome.org in build/ and installs it.
# With --pack it only builds it.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
mkdir -p build
gnome-extensions pack --force --out-dir=build --podir=po \
    --extra-source=plan.js --extra-source=color.js --extra-source=LICENSE
ZIP="build/dock-scroll@casz.cl.shell-extension.zip"
echo "Package: $ZIP"
[[ "${1:-}" == --pack ]] && exit
gnome-extensions install --force "$ZIP"
echo "Installed. On Wayland, log out and back in to load it."
