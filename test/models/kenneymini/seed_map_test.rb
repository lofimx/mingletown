require "test_helper"

class Kenneymini::SeedMapTest < ActiveSupport::TestCase
  MAPS = { "plaza" => Kenneymini::SeedMap.plaza, "meeting-room" => Kenneymini::SeedMap.meeting_room }.freeze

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

  test "Plaza and the Meeting Room link to each other" do
    assert_equal [ "meeting-room" ], MAPS["plaza"]["portals"].map { |p| p["to"] }
    assert_equal [ "plaza" ], MAPS["meeting-room"]["portals"].map { |p| p["to"] }
  end

  test "seeding sets each map's video mode and capacity" do
    Kenneymini::SeedMap.seed!
    plaza = Kenneymini::Map.find_by!(slug: "plaza")
    room = Kenneymini::Map.find_by!(slug: "meeting-room")
    assert_equal [ "explicit", nil ], [ plaza.video_mode, plaza.capacity ]
    assert_equal [ "room", 6 ], [ room.video_mode, room.capacity ]
  end
end
