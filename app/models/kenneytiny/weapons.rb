module Kenneytiny
  # The weapons Kenney Tiny has tiles for (catalogue.yml's weapons:), and
  # each one's picture (Framework::Weapons has their stats).
  module Weapons
    def self.kinds = Catalogue.weapon_art.keys

    def self.art = Catalogue.weapon_art
  end
end
