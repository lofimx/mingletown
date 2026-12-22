require "test_helper"

class Kenneymini::SeedMapTest < ActiveSupport::TestCase
  include ShopLayoutAssertions
  MAPS = Kenneymini::SeedMap::MAPS.to_h { |slug, _| [ slug, Kenneymini::SeedMap.public_send(slug.underscore) ] }.freeze

  MAPS.each do |slug, data|
    test "#{slug}: covers its floor and keeps the spawn free" do
      blocked = data["objects"].select { |o| o["blocks"] }.map { |o| [ o["x"], o["z"] ] }
      ground = data["ground"].map { |g| [ g["x"], g["z"] ] }
      spawn = [ data["spawn"]["x"], data["spawn"]["z"] ]
      assert_includes ground, spawn
      assert_not_includes blocked, spawn
    end

    test "#{slug}: every model exists in the imported assets" do
      models = (data["ground"] + data["objects"]).map { |p| "#{p['pack']}/#{p['model']}" }.uniq
      missing = models.reject { |m| Rails.public_path.join("kenneymini/assets/#{m}.glb").exist? }
      assert_empty missing
    end

    test "#{slug}: portals are walkable and their arrival points land on free ground elsewhere" do
      data["portals"].each do |portal|
        target = MAPS.fetch(portal["to"])
        here = data["objects"].select { |o| o["blocks"] }.map { |o| [ o["x"], o["z"] ] }
        assert_not_includes here, [ portal["x"], portal["z"] ]

        arrive = [ portal["arrive"]["x"], portal["arrive"]["z"] ]
        blocked = target["objects"].select { |o| o["blocks"] }.map { |o| [ o["x"], o["z"] ] }
        portal_cells = target["portals"].map { |p| [ p["x"], p["z"] ] }
        assert_includes target["ground"].map { |g| [ g["x"], g["z"] ] }, arrive
        assert_not_includes blocked, arrive
        assert_not_includes portal_cells, arrive, "arriving on a portal would bounce you straight back"
      end
    end
  end

  test "the Plaza links to the Meeting Room and, through its tent, the Shop; each links back" do
    assert_equal %w[ meeting-room shop ], MAPS["plaza"]["portals"].map { |p| p["to"] }
    assert_equal [ "plaza" ], MAPS["meeting-room"]["portals"].map { |p| p["to"] }
    assert_equal [ "plaza" ], MAPS["shop"]["portals"].map { |p| p["to"] }
    tent = MAPS["plaza"]["objects"].find { it["model"] == "tent" }
    assert_equal [ 17, 11, false ], tent.values_at("x", "z", "blocks"), "the tent is the portal"
  end

  test "the Shop's shopkeeper sells from behind a counter, and has nothing to take for free" do
    usables = Kenneymini::Map.new(map_data: MAPS["shop"]).usables
    assert_equal [ [ 4, 1, "Shopkeeper" ] ], usables.select { it["kind"] == "shop" }.map { it.values_at("x", "z", "name") }
    assert_behind_counter MAPS["shop"], keeper: [ 4, 1 ], front: [ 4, 3 ]
    assert_equal [ "shop" ], usables.map { it["kind"] }.uniq - %w[ barrel sign ]
    assert_not usables.any? { %w[ weapon rack ].include?(it["kind"]) }
  end

  test "an existing Plaza gets the tent's portal to the Shop once, leaving the rest alone" do
    old = MAPS["plaza"].deep_dup
    old["portals"].reject! { it["to"] == "shop" }
    old["objects"].find { it["model"] == "tent" }["blocks"] = true
    opened = Kenneymini::SeedMap.with_shop_tent(old)
    assert_equal MAPS["plaza"]["portals"].sort_by { it["to"] }, opened["portals"].sort_by { it["to"] }
    assert_equal false, opened["objects"].find { it["model"] == "tent" }["blocks"]
    assert_equal true, old["objects"].find { it["model"] == "tent" }["blocks"], "the original is left alone"
    assert_equal opened, Kenneymini::SeedMap.with_shop_tent(opened), "twice is the same as once"
  end

  test "seeding sets each map's video mode and capacity" do
    Kenneymini::SeedMap.seed!
    plaza = Kenneymini::Map.find_by!(slug: "plaza")
    room = Kenneymini::Map.find_by!(slug: "meeting-room")
    assert_equal [ "explicit", nil ], [ plaza.video_mode, plaza.capacity ]
    assert_equal [ "room", 6 ], [ room.video_mode, room.capacity ]
  end

  test "every seed map passes the map editor's checks" do
    sizes = MAPS.transform_values { { "width" => it["width"], "height" => it["height"] } }
    MAPS.each { |slug, data| assert Kenneymini::MapValidator.call(data, destinations: sizes).ok?, slug }
  end

  test "an existing Shop is refitted once; one a moderator rebuilt is left alone" do
    old = MAPS["shop"].deep_dup
    old["objects"].reject! { it["model"] == "character-employee" } # the old Shop sold at its cash register (4, 2)
    assert_equal MAPS["shop"], Kenneymini::SeedMap.refit("shop", old)
    rebuilt = MAPS["shop"].deep_dup.tap { |d| d["objects"] = [] }
    assert_equal rebuilt, Kenneymini::SeedMap.refit("shop", rebuilt)
  end
end
