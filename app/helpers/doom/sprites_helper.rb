module Doom
  module SpritesHelper
    ASSETS_URL = "/doom/assets".freeze

    # A character's picture (made by script/doom/import_freedoom.rb), scaled up crisply (decorative: label what it's in).
    def dm_character(id, size: 64)
      image_tag("#{ASSETS_URL}/characters/#{id}.png", alt: "", class: "dm-sprite", height: size, "aria-hidden": "true")
    end

    # A weapon's picture (decorative).
    def dm_weapon(kind, size: 32)
      image_tag("#{ASSETS_URL}/weapons/#{kind}.png", alt: "", class: "dm-sprite", height: size, "aria-hidden": "true")
    end

    # A decorative icon from the sprite in doom/shared/_icons (label the control, not the icon).
    def dm_icon(name)
      tag.svg(tag.use(href: "#dm-icon-#{name}"), class: "dm-icon", "aria-hidden": "true", focusable: "false")
    end
  end
end
