module Doom
  # The things Mingle Town knows, by DoomEd number (pure): what each is
  # called, what the action button does with it (a Framework::Treasure
  # container kind, "sign", "shop", "npc" or "weapon"), the weapon kind
  # (Framework::Weapons) a pickup gives, and the sprite it's drawn with (its
  # 4-letter name in freedoom.wad or office.wad; "PLAY" with a character's
  # colours for people), and how wide it is if it's solid (map units, as
  # Doom's radius; nil: you walk through it). The help page lists them all
  # for WAD authors.
  module Things
    Thing = Data.define(:type, :name, :use, :weapon, :sprite, :character, :radius) do
      def as_wire = { type:, name:, use:, weapon:, sprite:, character:, radius: }.compact
    end

    PLAYER_START = 1

    ALL = [
      # Mingle Town's own things (office.wad's sprites).
      [ 30001, "Notice stand", "sign", nil, "OSGN", nil, 12 ],
      [ 30002, "Desk drawer", "small", nil, "ODRW", nil, 12 ],
      [ 30003, "Filing cabinet", "barrel", nil, "OCAB", nil, 14 ],
      [ 30004, "Supply cupboard", "chest", nil, "OCUP", nil, 22 ],
      [ 30005, "Safe", "big_chest", nil, "OSAF", nil, 16 ],
      [ 30006, "Clerk", "shop", nil, "PLAY", "orange", 16 ],
      [ 30007, "Robin", "npc", nil, "PLAY", "purple", 16 ],
      [ 30020, "Desk", nil, nil, "ODSK", nil, 26 ],
      [ 30021, "Office chair", nil, nil, "OCHR", nil, nil ],
      [ 30022, "Potted plant", nil, nil, "OPLT", nil, 12 ],
      [ 30023, "Water cooler", nil, nil, "OCOL", nil, 10 ],
      [ 30024, "Coffee machine", nil, nil, "OCOF", nil, 12 ],
      # Doom's own numbers, drawn with Freedoom's sprites.
      [ 2035, "Barrel", "barrel", nil, "BAR1", nil, 10 ],
      [ 2005, "Chainsaw", "weapon", "chainsaw", "CSAW", nil, nil ],
      [ 2001, "Shotgun", "weapon", "shotgun", "SHOT", nil, nil ],
      [ 82, "Double shotgun", "weapon", "double_shotgun", "SGN2", nil, nil ],
      [ 2002, "Chaingun", "weapon", "chaingun", "MGUN", nil, nil ],
      [ 2003, "Rocket launcher", "weapon", "rocket_launcher", "LAUN", nil, nil ],
      [ 2004, "Plasma rifle", "weapon", "plasma_rifle", "PLAS", nil, nil ],
      [ 2006, "Energy cannon", "weapon", "energy_cannon", "BFUG", nil, nil ],
      [ 2028, "Lamp", nil, nil, "COLU", nil, 16 ],
      [ 85, "Tall lamp", nil, nil, "TLMP", nil, 16 ],
      [ 86, "Short lamp", nil, nil, "TLP2", nil, 16 ],
      [ 34, "Candle", nil, nil, "CAND", nil, nil ],
      [ 35, "Candelabra", nil, nil, "CBRA", nil, 16 ],
      [ 48, "Tech column", nil, nil, "ELEC", nil, 16 ],
      [ 43, "Burnt tree", nil, nil, "TRE1", nil, 16 ],
      [ 54, "Big tree", nil, nil, "TRE2", nil, 32 ],
      [ 70, "Burning barrel", nil, nil, "FCAN", nil, 16 ],
      [ 30, "Tall green pillar", nil, nil, "COL1", nil, 16 ],
      [ 31, "Short green pillar", nil, nil, "COL2", nil, 16 ],
      [ 32, "Tall red pillar", nil, nil, "COL3", nil, 16 ],
      [ 33, "Short red pillar", nil, nil, "COL4", nil, 16 ]
    ].to_h { |type, name, use, weapon, sprite, character, radius| [ type, Thing.new(type:, name:, use:, weapon:, sprite:, character:, radius:) ] }.freeze

    def self.get(type) = ALL[type]

    # The pickup thing for each weapon kind: its sprite is the weapon's picture.
    def self.weapon_art = ALL.values.select(&:weapon).to_h { [ it.weapon, "#{it.sprite}A0" ] }

    def self.as_wire = ALL.values.map(&:as_wire)
  end
end
