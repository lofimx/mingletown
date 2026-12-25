module Pali
  module WorldHelper
    # A decorative icon from the sprite in pali/shared/_icons (label the control, not the icon).
    def pl_icon(name)
      tag.svg(tag.use(href: "#pl-icon-#{name}"), class: "pl-icon", "aria-hidden": "true", focusable: "false")
    end

    # A country's flag (Pali::Region), as decorative as an icon.
    def pl_flag(region)
      tag.svg(tag.use(href: "#pl-icon-flag_#{region}"), class: "pl-flag", "aria-hidden": "true", focusable: "false")
    end

    # A character's portrait in an era's clothes (rendered by script/pali/render_models.ts).
    # Decorative: label what it's in.
    def pl_character_preview(character, era:, size: 56)
      image_tag("/pali/assets/characters/previews/#{Character.model(character, era)}.png",
                width: size, height: size, alt: "", class: "pl-preview", loading: "lazy", decoding: "async")
    end
  end
end
