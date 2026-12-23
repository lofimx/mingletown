module Doom
  # The weapons Doom has sprites for, and each one's picture (a sprite
  # frame's lump name); Framework::Weapons has their stats. Foam darts have
  # no pickup: every claimed name is given a blaster (Player#arm!).
  module Weapons
    FOAM = "foam_dart".freeze

    def self.art = { FOAM => "PISGA0", **Things.weapon_art }

    def self.kinds = art.keys
  end
end
