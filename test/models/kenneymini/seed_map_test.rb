require "test_helper"

class Kenneymini::SeedMapTest < ActiveSupport::TestCase
  include ShopLayoutAssertions
  MAPS = Kenneymini::SeedMap::MAPS.to_h { |slug, _| [ slug, Kenneymini::SeedMap.town_map(slug) ] }.freeze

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

  test "the Plaza links to the Meeting Room, the Welcome room and, through its tent, the Shop; each links back" do
    assert_equal %w[ meeting-room shop welcome ], MAPS["plaza"]["portals"].map { |p| p["to"] }.sort
    assert_equal [ "plaza" ], MAPS["welcome"]["portals"].map { |p| p["to"] }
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

  # The cells you can walk to from the spawn (4-neighbour, around anything that blocks).
  def reachable(data)
    floor = data["ground"].map { [ it["x"], it["z"] ] }.to_set - data["objects"].select { it["blocks"] }.map { [ it["x"], it["z"] ] }
    seen = Set[[ data["spawn"]["x"], data["spawn"]["z"] ]]
    queue = seen.to_a
    while (x, z = queue.shift)
      [ [ 1, 0 ], [ -1, 0 ], [ 0, 1 ], [ 0, -1 ] ].each do |dx, dz|
        cell = [ x + dx, z + dz ]
        queue << cell if floor.include?(cell) && seen.add?(cell)
      end
    end
    seen
  end

  def within_reach?(cells, x, z) = cells.any? { |cx, cz| (cx - x).abs + (cz - z).abs <= 1 }

  test "the Welcome room: a click-to-call room, its sign by the spawn (linking to the world list), Security, and the way to the Plaza at the far end" do
    data = MAPS["welcome"]
    assert_equal({ name: "Welcome", video_mode: "explicit", capacity: nil }, Kenneymini::SeedMap::MAPS["welcome"])
    usables = Kenneymini::Map.new(map_data: data).usables
    assert_equal %w[ npc sign ], usables.map { it["kind"] }.sort, "nothing else to use"

    spawn = data["spawn"].values_at("x", "z")
    sign = usables.find { it["kind"] == "sign" }
    assert_operator (sign["x"] - spawn[0]).abs + (sign["z"] - spawn[1]).abs, :<=, 1, "readable where you appear"
    assert_equal({ "label" => "Choose a world", "path" => "/worlds" }, sign["link"])
    assert_match "Plaza", sign["text"]

    security = usables.find { it["kind"] == "npc" }
    assert_equal "Security", security["name"]
    assert_match "not a real person", security["text"]

    door = data["portals"].sole
    assert_equal [ "plaza", "Plaza" ], door.values_at("to", "label")
    assert_operator door["x"] - spawn[0], :>=, 10, "at the other side of the room"

    cells = reachable(data)
    assert_includes cells, door.values_at("x", "z")
    assert within_reach?(cells, sign["x"], sign["z"])
    assert within_reach?(cells, security["x"], security["z"])
  end

  test "only the town has the Welcome room: the Office template's Plaza has no door to it" do
    office = Kenneymini::SpaceTemplate.find("office").maps
    assert_equal %w[ meeting-room plaza shop ], office.map(&:slug).sort
    assert_not office.find { it.slug == "plaza" }.map_data["portals"].any? { it["to"] == "welcome" }
  end

  test "an existing Plaza gets its Welcome door once, unless something is already there" do
    old = MAPS["plaza"].deep_dup
    door = old["portals"].find { it["to"] == "welcome" }
    old["portals"].delete(door)
    old["objects"].reject! { it.values_at("x", "z") == door.values_at("x", "z") }
    added = Kenneymini::SeedMap.with_welcome_door(old)
    assert_equal MAPS["plaza"]["portals"].sort_by { it["to"] }, added["portals"].sort_by { it["to"] }
    assert_equal MAPS["plaza"]["objects"].sort_by(&:to_a), added["objects"].sort_by(&:to_a)
    assert_equal added, Kenneymini::SeedMap.with_welcome_door(added), "twice is the same as once"

    built_on = old.deep_dup.tap { it["objects"] << { "pack" => "skate", "model" => "bench", "x" => door["x"], "z" => door["z"], "rot" => 0, "blocks" => true } }
    assert_equal built_on, Kenneymini::SeedMap.with_welcome_door(built_on), "a moderator's bench stays"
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
