module Kenneytiny
  module SpritesHelper
    ASSETS_URL = "/kenneytiny/assets".freeze

    # One tile from a Tiny sprite sheet, scaled up crisply (decorative: label what it's in).
    def kt_tile(ref, size: 64)
      tile = Tile.parse(ref)
      tag.span(class: "kt-tile", "aria-hidden": "true",
        style: "--kt-sheet: url(#{ASSETS_URL}/#{tile.pack}/tilemap.png); --kt-cols: #{tile.columns}; --kt-col: #{tile.column}; --kt-row: #{tile.row}; --kt-size: #{size}px")
    end

    def kt_character(id, size: 64) = kt_tile(Character::TILES.fetch(id), size: size)

    # A decorative icon from the sprite in kenneytiny/shared/_icons (label the control, not the icon).
    def kt_icon(name)
      tag.svg(tag.use(href: "#kt-icon-#{name}"), class: "kt-icon", "aria-hidden": "true", focusable: "false")
    end
  end
end
