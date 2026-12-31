#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
DEST="$HOME/.local/share/gnome-shell/extensions/dock-scroll@casz.cl"
mkdir -p "$DEST"
cp metadata.json extension.js plan.js "$DEST/"
echo "Instalada en $DEST. En Wayland, cierra sesión y vuelve a entrar para cargarla."
