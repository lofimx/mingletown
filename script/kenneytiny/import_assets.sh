#!/usr/bin/env bash
# Imports Kenney's "Tiny" packs for the Kenney Tiny world: all seven of them.
#
# All CC0 (https://kenney.nl/assets/series:Tiny). Either download the zips by
# hand ("Continue without donating" on each pack's page):
#
#   https://kenney.nl/assets/tiny-town      https://kenney.nl/assets/tiny-farm
#   https://kenney.nl/assets/tiny-dungeon   https://kenney.nl/assets/tiny-factory
#   https://kenney.nl/assets/tiny-battle    https://kenney.nl/assets/tiny-city
#   https://kenney.nl/assets/tiny-ski
#
# and run:  script/kenneytiny/import_assets.sh ~/Downloads
#
# or let the script fetch them into a directory first (it follows the same
# "Continue without donating" link the page does):
#
#   script/kenneytiny/import_assets.sh --fetch ~/Downloads/kenney-tiny
#
# Only runtime files are copied: each pack's packed sprite sheet
# (Tilemap/tilemap_packed.png: 16 x 16 px tiles, no spacing; 12 x 11 tiles,
# except Battle's 18 x 11) and its License.txt. Tiles are referred to as
# "<pack>:<index>", where index is row * columns + column on that sheet
# (see Kenneytiny::Tile::PACKS and PACKS in app/frontend/kenneytiny/core/TileMap.ts).
set -euo pipefail

FETCH=false
if [ "${1:-}" = "--fetch" ]; then
    FETCH=true
    shift
fi
ZIP_DIR="${1:?usage: $0 [--fetch] <directory containing kenney_tiny*.zip>}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DEST="$ROOT/public/kenneytiny/assets"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

PACKS="town dungeon battle ski farm factory city"

# kenney.nl's download button asks /download-link/<hex of "assets/tiny-<pack>">
# for a short-lived URL, using the page's session cookie. (kenney.nl refuses
# curl's default user agent.)
UA="Mozilla/5.0 (compatible; kenneytiny-import)"
fetch() {
    local pack="$1" page="https://kenney.nl/assets/tiny-$1" jar="$WORK/cookies" id url
    id="$(printf 'assets/tiny-%s' "$pack" | od -An -tx1 | tr -d ' \n')"
    curl -fsSL -A "$UA" -c "$jar" -b "$jar" -o /dev/null "$page"
    url="$(curl -fsSL -A "$UA" -b "$jar" -H "Referer: $page" "https://kenney.nl/download-link/$id" |
        sed -n 's/.*"url":"\([^"]*\)".*/\1/p' | sed 's|\\/|/|g')"
    [ -n "$url" ] || { echo "kenney.nl gave no download link for tiny-$pack" >&2; exit 1; }
    mkdir -p "$ZIP_DIR"
    curl -fsSL -A "$UA" -b "$jar" -o "$ZIP_DIR/kenney_tiny-$pack.zip" "$url"
}

for pack in $PACKS; do
    $FETCH && fetch "$pack"
    # Kenney's zips are kenney_tiny-<pack>[_version].zip (older ones kenney_tiny<pack>.zip).
    zip="$(ls "$ZIP_DIR"/kenney_tiny*"$pack"*.zip 2>/dev/null | head -1 || true)"
    if [ -z "$zip" ]; then
        echo "Missing the Tiny $pack zip (kenney_tiny-$pack*.zip) in $ZIP_DIR" >&2
        exit 1
    fi
    mkdir -p "$WORK/$pack"
    unzip -qo "$zip" -d "$WORK/$pack"
    grep -q "CC0" "$WORK/$pack/License.txt" || { echo "tiny-$pack isn't CC0?" >&2; exit 1; }
    rm -rf "${DEST:?}/$pack"
    mkdir -p "$DEST/$pack"
    cp "$WORK/$pack/Tilemap/tilemap_packed.png" "$DEST/$pack/tilemap.png"
    cp "$WORK/$pack/License.txt" "$DEST/$pack/License.txt"
    echo "  $pack: $(file -b "$DEST/$pack/tilemap.png" | cut -d, -f2)"
done

du -sh "$DEST"
