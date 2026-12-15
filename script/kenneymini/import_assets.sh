#!/usr/bin/env bash
# Imports the Kenney "Mini" packs used by the Kenney Mini world.
#
# kenney.nl blocks automated downloads, so download these zips by hand
# (all CC0, https://kenney.nl/assets/series:Mini) into one directory:
#
#   https://kenney.nl/assets/mini-characters
#   https://kenney.nl/assets/mini-dungeon
#   https://kenney.nl/assets/mini-shop
#   https://kenney.nl/assets/mini-arena
#   https://kenney.nl/assets/mini-arcade
#   https://kenney.nl/assets/mini-skate
#   https://kenney.nl/assets/mini-forest
#
# Then run:  script/kenneymini/import_assets.sh ~/Downloads
#
# Only runtime files are copied: Models/GLB format/*.glb and that pack's
# Textures/colormap.png (each pack has its own colormap), plus the character
# preview images for the character picker.
set -euo pipefail

ZIP_DIR="${1:?usage: $0 <directory containing kenney_mini-*.zip>}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DEST="$ROOT/public/kenneymini/assets"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

PACKS="characters dungeon shop arena arcade skate forest"

for pack in $PACKS; do
    zip="$(ls "$ZIP_DIR"/kenney_mini-"$pack"*.zip 2>/dev/null | head -1 || true)"
    if [ -z "$zip" ]; then
        echo "Missing kenney_mini-$pack*.zip in $ZIP_DIR" >&2
        exit 1
    fi
    mkdir -p "$WORK/$pack"
    unzip -qo "$zip" -d "$WORK/$pack"
    src="$WORK/$pack/Models/GLB format"
    rm -rf "${DEST:?}/$pack"
    mkdir -p "$DEST/$pack/Textures"
    cp "$src"/*.glb "$DEST/$pack/"
    cp "$src/Textures/colormap.png" "$DEST/$pack/Textures/"
    cp "$WORK/$pack/License.txt" "$DEST/$pack/License.txt"
    if [ "$pack" = "characters" ]; then
        mkdir -p "$DEST/$pack/previews"
        cp "$WORK/$pack/Previews"/character-*.png "$DEST/$pack/previews/"
    fi
    echo "  $pack: $(ls "$DEST/$pack"/*.glb | wc -l) models"
done

du -sh "$DEST"
