module Kenneymini
  # The weapons Kenney Mini has models for (Framework::Weapons has their
  # stats): MODELS lying on maps, which players can take, and ART, the
  # characters pack's copies, made to be held (on the arm-right bone) and used
  # as each weapon's picture. Blasters (weapon-shooter) are left out.
  module Weapons
    MODELS = {
      "characters/weapon-sword" => "sword", "dungeon/weapon-sword" => "sword", "arena/weapon-sword" => "sword",
      "characters/weapon-spear" => "spear", "dungeon/weapon-spear" => "spear", "arena/weapon-spear" => "spear",
      "characters/weapon-bow" => "bow", "forest/weapon-bow" => "bow"
    }.freeze

    ART = { "sword" => "characters/weapon-sword", "spear" => "characters/weapon-spear", "bow" => "characters/weapon-bow" }.freeze

    def self.kinds = ART.keys

    def self.art = ART
  end
end
