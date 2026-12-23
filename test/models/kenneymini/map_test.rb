require "test_helper"

class Kenneymini::MapTest < ActiveSupport::TestCase
  test "capacity counts other occupants only" do
    room = meeting_room
    room.update!(capacity: 1)
    zed = username("Zed")
    assert_not room.full_for?(zed)

    Presence.claim(zed, token: "z")
    Presence.locate(zed, "z", world: "kenneymini", location: room.location)
    assert_not room.full_for?(zed), "you don't count against yourself"
    assert room.full_for?(username("Amy"))
  end

  test "no capacity means unlimited" do
    assert_not plaza.full_for?(username("Amy"))
  end

  test "finds the portal leading to another map" do
    assert_equal "Meeting Room", plaza.portal_to(meeting_room)["label"]
    assert_nil meeting_room.portal_to(meeting_room)
  end

  test "only known video modes are allowed" do
    assert_not plaza.update(video_mode: "telepathy")
  end
end

class Kenneymini::MapSoftDeleteTest < ActiveSupport::TestCase
  test "soft delete hides a map from players and portals, and restore brings both back" do
    room = meeting_room
    assert_equal %w[ meeting-room shop welcome ], plaza.visible_portals.map { it["to"] }

    room.soft_delete!
    assert room.deleted?
    assert_not_includes Kenneymini::Map.live, room
    assert_includes Kenneymini::Map.deleted, room
    assert_equal %w[ shop welcome ], plaza.visible_portals.map { it["to"] }
    assert_equal %w[ meeting-room shop welcome ], plaza.portals.map { it["to"] }, "the portal is kept for a restore"
    assert_equal %w[ shop welcome ], plaza.player_map_data["portals"].map { it["to"] }

    room.restore!
    assert_equal %w[ meeting-room shop welcome ], plaza.reload.visible_portals.map { it["to"] }
  end

  test "a space's home map can't be deleted" do
    assert plaza.home?
    assert_raises(ActiveRecord::RecordNotDestroyed) { plaza.soft_delete! }
    assert_not plaza.reload.deleted?
  end

  test "deleted slugs stay reserved" do
    meeting_room.update_columns(deleted_at: Time.current)
    assert_not town.maps.new(name: "Again", slug: "meeting-room", video_mode: "room").valid?
  end

  test "seeding never overwrites an edited map" do
    plaza.update!(name: "Town Square")
    Kenneymini::SeedMap.seed!
    assert_equal "Town Square", plaza.reload.name
  end

  test "usables: Kenney Mini's chests, barrels, pots and baskets, its banners as signs (with links), shopkeepers as shops and Security as someone to talk to" do
    o = ->(model, x, **extra) { { "pack" => model.split("/").first, "model" => model.split("/").last, "x" => x, "z" => 0, "rot" => 0, **extra } }
    map = town.maps.new(map_data: { "objects" => [
      o.("dungeon/chest", 0), o.("dungeon/barrel", 1), o.("dungeon/pot", 2), o.("shop/shopping-basket", 3),
      o.("dungeon/banner", 4, "sign" => { "text" => "Welcome" }), o.("arena/banner", 5), o.("dungeon/coin", 6),
      o.("arena/weapon-rack", 7), o.("forest/weapon-bow", 8), o.("characters/weapon-shooter", 9), o.("shop/character-employee", 10), o.("shop/cash-register", 11),
      o.("characters/character-male-c", 12, "sign" => { "text" => "Hello!" }),
      o.("dungeon/banner", 13, "sign" => { "text" => "Go", "link" => { "label" => "Choose a world", "path" => "/worlds" } })
    ] })
    assert_equal [
      { "x" => 0, "z" => 0, "kind" => "chest", "name" => "Chest" }, { "x" => 1, "z" => 0, "kind" => "barrel", "name" => "Barrel" },
      { "x" => 2, "z" => 0, "kind" => "small", "name" => "Pot" }, { "x" => 3, "z" => 0, "kind" => "small", "name" => "Shopping basket" },
      { "x" => 4, "z" => 0, "kind" => "sign", "name" => "Banner", "text" => "Welcome", "dynamic" => false },
      { "x" => 5, "z" => 0, "kind" => "sign", "name" => "Banner", "text" => "", "dynamic" => false },
      { "x" => 7, "z" => 0, "kind" => "rack", "name" => "Weapon rack" },
      { "x" => 8, "z" => 0, "kind" => "weapon", "name" => "Bow", "weapon" => "bow" },
      { "x" => 10, "z" => 0, "kind" => "shop", "name" => "Shopkeeper" },
      { "x" => 12, "z" => 0, "kind" => "npc", "name" => "Security", "text" => "Hello!" },
      { "x" => 13, "z" => 0, "kind" => "sign", "name" => "Banner", "text" => "Go", "dynamic" => false, "link" => { "label" => "Choose a world", "path" => "/worlds" } }
    ], map.usables
  end

  test "weapons: Kenney Mini has swords, spears and bows, held as the characters pack's models" do
    assert_equal %w[ bow spear sword ], Kenneymini::Weapons.kinds.sort
    assert_equal "characters/weapon-sword", Kenneymini::Weapons.art.fetch("sword")
    Kenneymini::Weapons::MODELS.each do |model, kind|
      assert Framework::Weapons.get(kind), model
      assert Kenneymini::Catalogue.entry(*model.split("/")), "#{model} is in the catalogue"
    end
  end
end
