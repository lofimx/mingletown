module Kenneytiny
  # The playable characters: people and creatures from the Tiny packs' sheets.
  module Character
    TILES = {
      "wizard" => "dungeon:84",
      "villager" => "dungeon:85",
      "blacksmith" => "dungeon:86",
      "viking" => "dungeon:87",
      "barbarian" => "dungeon:88",
      "knight" => "dungeon:96",
      "guard" => "dungeon:97",
      "squire" => "dungeon:98",
      "princess" => "dungeon:99",
      "elder" => "dungeon:100",
      "monk" => "dungeon:111",
      "ranger" => "dungeon:112",
      "cyclops" => "dungeon:109",
      "slime" => "dungeon:108",
      "ghost" => "dungeon:121",
      "farmer" => "farm:108",
      "farmhand" => "farm:109",
      "sheep" => "farm:120",
      "cow" => "farm:121",
      "chicken" => "farm:122",
      "townswoman" => "city:108",
      "townsman" => "city:120",
      "officer" => "city:121",
      "worker" => "factory:120",
      "skier" => "ski:70",
      "snowboarder" => "ski:82",
      "snowman" => "ski:69",
      "yeti" => "ski:78",
      "grey-soldier" => "battle:106",
      "green-soldier" => "battle:124",
      "blue-soldier" => "battle:142",
      "red-soldier" => "battle:160",
      "orange-soldier" => "battle:178"
    }.freeze

    ALL = TILES.keys.freeze

    def self.valid?(id) = TILES.key?(id)

    def self.label(id) = id.to_s.tr("-", " ").capitalize

    def self.tile(id) = Tile.parse(TILES.fetch(id))
  end
end
