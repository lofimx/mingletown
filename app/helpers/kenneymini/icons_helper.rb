module Kenneymini
  module IconsHelper
    # A decorative icon from the sprite in kenneymini/shared/_icons (label the control, not the icon).
    def km_icon(name)
      tag.svg(tag.use(href: "#km-icon-#{name}"), class: "km-icon", "aria-hidden": "true", focusable: "false")
    end

    def km_character_preview(character)
      "/kenneymini/assets/characters/previews/#{character}.png"
    end
  end
end
