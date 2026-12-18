module Kenneytiny
  # One 16 x 16 tile on a Tiny pack's sprite sheet, written "<pack>:<index>"
  # (index = row * columns + column; see script/kenneytiny/import_assets.sh).
  class Tile < Data.define(:pack, :index)
    # Each pack's sheet width in tiles; every sheet is 11 tiles high.
    # Mirrors PACKS in app/frontend/kenneytiny/core/TileMap.ts.
    PACKS = { "town" => 12, "dungeon" => 12, "battle" => 18, "ski" => 12, "farm" => 12, "factory" => 12, "city" => 12 }.freeze
    ROWS = 11

    def self.parse(ref)
      pack, index = ref.to_s.split(":", 2)
      columns = PACKS[pack]
      raise ArgumentError, "unknown tile #{ref.inspect}" unless columns && index.to_s.match?(/\A\d+\z/) && Integer(index, 10) < columns * ROWS

      new(pack: pack, index: Integer(index, 10))
    end

    def self.valid?(ref)
      parse(ref)
      true
    rescue ArgumentError
      false
    end

    def columns = PACKS.fetch(pack)

    def column = index % columns

    def row = index / columns

    def to_s = "#{pack}:#{index}"
  end
end
