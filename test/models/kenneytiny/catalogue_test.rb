require "test_helper"

class Kenneytiny::CatalogueTest < ActiveSupport::TestCase
  Catalogue = Kenneytiny::Catalogue

  test "covers every Tiny pack" do
    assert_equal Kenneytiny::Tile::PACKS.keys.sort, Catalogue.packs.map(&:key).sort
  end

  test "every named, ground, walkable and stamp tile is on its pack's sheet" do
    Catalogue.packs.each do |pack|
      size = pack.columns * Kenneytiny::Tile::ROWS
      (pack.names.keys + pack.ground.to_a + pack.walkable.to_a + pack.flat.to_a + pack.overhead.to_a).each { assert it.between?(0, size - 1), "#{pack.key}:#{it}" }
    end
    Catalogue.stamps.each { |stamp| stamp.refs.each { assert Kenneytiny::Tile.valid?(it), "#{stamp.name}: #{it}" } }
  end

  test "names tiles" do
    assert_equal "Grass", Catalogue.name("town:0")
    assert_equal "Piste", Catalogue.name("ski:2")
  end

  test "ground tiles go on the floor layer; other tiles are objects that block unless walkable" do
    assert Catalogue.ground?("town:0")
    assert_not Catalogue.ground?("town:16")
    assert Catalogue.blocks?("town:16")
    assert_not Catalogue.blocks?("town:29") # mushrooms
  end

  test "stamps are rows of tiles with gaps, each with a unique id" do
    yard = Catalogue.stamps.find { it.name == "Fenced yard" }
    assert_equal [ "town:44", "town:45", "town:46" ], yard.rows.first
    assert_nil yard.rows[1][1]
    ids = Catalogue.stamps.map(&:id)
    assert_equal ids.uniq, ids
  end

  test "as_json is what the editor's palette needs" do
    town = Catalogue.as_json[:packs].find { it[:key] == "town" }
    assert_equal({ key: "town", name: "Town", columns: 12, rows: 11 }, town.slice(:key, :name, :columns, :rows))
    assert_includes town[:ground], 0
    assert_includes town[:flat], 17
    assert_includes town[:overhead], 113
    assert_equal "Grass", town[:names][0]
    assert Catalogue.as_json[:stamps].any? { it[:name] == "Red cottage" && it[:layer] == "objects" }
  end

  test "each tile is on at most one of ground, flat and overhead, and walkable is only about objects" do
    Catalogue.packs.each do |pack|
      assert_empty pack.ground & pack.flat, "#{pack.key}: ground tiles are flat already"
      assert_empty pack.ground & pack.overhead, pack.key
      assert_empty pack.flat & pack.overhead, pack.key
      assert_empty pack.ground & pack.walkable, "#{pack.key}: ground is always walkable"
    end
  end

  test "people can walk under every overhead object (or it would never be over anyone)" do
    Catalogue.packs.each { |pack| assert_empty pack.overhead - pack.walkable, pack.key }
  end

  test "every tile on every sheet has a name, for search and tooltips" do
    Catalogue.packs.each do |pack|
      assert_empty (0...pack.columns * Kenneytiny::Tile::ROWS).to_a - pack.names.keys, "#{pack.key}: unnamed"
    end
  end

  test "ground stamps are all ground tiles; object stamps use no ground tiles" do
    Catalogue.stamps.each do |stamp|
      grounds = stamp.refs.map { Catalogue.ground?(it) }
      assert grounds.all?, stamp.name if stamp.layer == "ground"
      assert grounds.none?, stamp.name if stamp.layer == "objects"
    end
  end

  test "objects are drawn flat, standing or overhead; ground tiles used as objects lie flat" do
    assert_equal "flat", Catalogue.layer("town:2") # flowers (ground)
    assert_equal "flat", Catalogue.layer("town:17") # sprouts
    assert_equal "standing", Catalogue.layer("town:16") # a tree
    assert_equal "overhead", Catalogue.layer("town:113") # the top of an archway
    assert_equal "flat", Catalogue.layer("battle:37") # a lake blocks walking, but lies flat
    assert Catalogue.blocks?("battle:37")
  end

  test "containers and signs: what the action button does with a tile" do
    assert_equal "chest", Catalogue.use("dungeon:90")
    assert_equal "big_chest", Catalogue.use("dungeon:89")
    assert_equal "barrel", Catalogue.use("farm:76") # a wooden crate
    assert_equal "small", Catalogue.use("town:107") # a sack
    assert_equal "sign", Catalogue.use("town:83")
    assert_nil Catalogue.use("dungeon:91"), "an open chest placed as scenery isn't a container"
    assert_nil Catalogue.use("town:16"), "trees and grass never hold treasure"
    assert_equal "shop", Catalogue.use("dungeon:86"), "the blacksmith: a shopkeeper"
    assert_nil Catalogue.use("dungeon:74"), "an anvil is just an anvil"
    assert_equal "barrel", Catalogue.use("dungeon:82"), "the barrel (on mine track)"
    assert_nil Catalogue.use("dungeon:67"), "mine track, not a barrel"
    assert_nil Catalogue.use("dungeon:68")
  end

  test "uses are treasure kinds, signs or shops; every use is an object, and open tiles belong to containers" do
    Catalogue.packs.each do |pack|
      pack.uses.each do |index, kind|
        assert_includes Framework::Treasure::KINDS + %w[ sign shop ], kind, "#{pack.key}:#{index}"
        assert_not pack.ground.include?(index), "#{pack.key}:#{index} is ground"
      end
      pack.opens.each_key { assert pack.uses[it], "#{pack.key}:#{it} opens but isn't a container" }
    end
    assert_equal "dungeon:91", Catalogue.opened("dungeon:90")
    assert_nil Catalogue.opened("dungeon:89"), "no open tile: the coin floats over it instead"
  end

  test "weapons: tiles you can take, each a weapon kind; the first tile of a kind is its picture" do
    assert_equal "sword", Catalogue.weapon("dungeon:104")
    assert_equal "hammer", Catalogue.weapon("factory:122")
    assert_equal "weapon", Catalogue.use("town:118"), "a bow lying about can be taken"
    assert_nil Catalogue.weapon("dungeon:101"), "shields aren't weapons"
    Catalogue.packs.each { |pack| pack.weapons.each { |index, kind| assert Framework::Weapons.get(kind), "#{pack.key}:#{index}: #{kind}" } }
    assert_equal "town:115", Catalogue.weapon_art.fetch("hammer"), "packs in order"
    assert_equal Catalogue.weapon_art.keys.sort, Kenneytiny::Weapons.kinds.sort
    assert_equal 15, Kenneytiny::Weapons.kinds.size
  end
end
