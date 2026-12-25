#!/usr/bin/env bash
# Copies the Kenney Mini models Pali builds on into script/pali/kenney/, the
# sources for script/pali/build_models.ts (which repaints them from Pali's
# own atlas and writes public/pali/assets/). Pali never loads Kenney Mini's
# copies (worlds stay liftable).
#
# kenney.nl blocks automated downloads, so download these zips by hand (all
# CC0, https://kenney.nl/assets/series:Mini) into one directory:
#
#   https://kenney.nl/assets/mini-characters
#   https://kenney.nl/assets/mini-dungeon
#   https://kenney.nl/assets/mini-forest
#   https://kenney.nl/assets/mini-skate
#
# Then run:  script/pali/import_kenney.sh ~/Downloads
set -euo pipefail

ZIP_DIR="${1:?usage: $0 <directory containing kenney_mini-*.zip>}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DEST="$ROOT/script/pali/kenney"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

# pack: the models Pali uses from it
declare -A MODELS=(
  [characters]="character-male-a character-male-b character-male-c character-male-d character-male-e character-male-f character-female-a character-female-b character-female-c character-female-d character-female-e character-female-f character-zombie"
  [dungeon]="pot stones character-orc"
  [forest]="tree plant fence"
  [skate]="bench"
)

for pack in "${!MODELS[@]}"; do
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
  for model in ${MODELS[$pack]}; do cp "$src/$model.glb" "$DEST/$pack/"; done
  cp "$src/Textures/colormap.png" "$DEST/$pack/Textures/"
  cp "$WORK/$pack/License.txt" "$DEST/$pack/License.txt"
  echo "  $pack: $(ls "$DEST/$pack"/*.glb | wc -l) models"
done

du -sh "$DEST"
