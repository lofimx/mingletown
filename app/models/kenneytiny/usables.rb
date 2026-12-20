module Kenneytiny
  # What the action button does with a Kenney Tiny map object (see
  # Framework::MapRecord#usables): its catalogue use and name, and the tile a
  # container is drawn as while open, if it has one, and a weapon's kind.
  module Usables
    def self.describe(object)
      tile = object["tile"].to_s
      return nil unless Tile.valid?(tile)

      kind = Catalogue.use(tile) or return nil
      opened = Catalogue.opened(tile)
      weapon = Catalogue.weapon(tile)
      { "kind" => kind, "name" => Catalogue.name(tile), **({ "opened" => opened } if opened), **({ "weapon" => weapon } if weapon) }
    end
  end
end
