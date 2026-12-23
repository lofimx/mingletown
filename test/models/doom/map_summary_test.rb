require "test_helper"

module Doom
  class MapSummaryTest < ActiveSupport::TestCase
    ROOM = LevelBuilder::Zone.new(floor: 0, ceiling: 128, floor_flat: "F", ceiling_flat: "C", light: 192, wall: "W")
    EXIT = LevelBuilder::Zone.new(floor: 0, ceiling: 128, floor_flat: "F", ceiling_flat: "C", light: 192, wall: "W", kind: :exit)

    def level(&block)
      b = LevelBuilder.new(rows: [ "....E", "...." ], zones: { "." => ROOM, "E" => EXIT })
      b.thing(Things::PLAYER_START, 1, 1, angle: 0)
      block&.call(b)
      Level.parse(b.lumps("MAP01").drop(1).to_h)
    end

    test "size, origin and spawn in cells (64 map units each), facing in the framework's radians" do
      data = MapSummary.call(level, wad_id: 7, lump: "MAP01")

      assert_equal({ "version" => 1, "wad_id" => 7, "lump" => "MAP01", "width" => 5, "height" => 2, "origin" => { "x" => 0, "y" => 0 } },
        data.slice("version", "wad_id", "lump", "width", "height", "origin"))
      assert_equal({ "x" => 1.0, "z" => 1.0, "facing" => Math::PI / 2 }, data["spawn"]) # Doom's angle 0 (east): facing +x
    end

    test "objects are the things Mingle Town can use, on their nearest cell; other things are left out" do
      data = MapSummary.call(level { |b| b.thing(30003, 2, 0); b.thing(30020, 3, 0); b.thing(30001, 0, 1) }, wad_id: 1, lump: "MAP01")

      assert_equal [ [ 30003, 2, 0, 1 ], [ 30001, 0, 1, 3 ] ], data["objects"].map { it.values_at("type", "x", "z", "thing") }
    end

    test "exits are the exit lines, at their midpoint's cell, with where you arrive: a cell in front of them" do
      data = MapSummary.call(level, wad_id: 1, lump: "MAP01")
      assert_equal [ { "line" => data["exits"].first["line"], "x" => 4, "z" => 0, "arrive" => { "x" => 3, "z" => 0, "facing" => -Math::PI / 2 } } ],
        data["exits"], "arriving back, you face away from the exit (west)"
    end

    test "keeps signs and portal destinations from before, by thing and line, when the WAD changes" do
      first = MapSummary.call(level { |b| b.thing(30001, 0, 1) }, wad_id: 1, lump: "MAP01")
      line = first["exits"].first["line"]
      first["objects"].first["sign"] = { "text" => "Hello" }
      first["portals"] = [ { "line" => line, "x" => 4, "z" => 0, "to" => "lobby", "label" => "Lobby", "arrive" => { "x" => 2, "z" => 2 } },
                           { "line" => 999, "x" => 0, "z" => 0, "to" => "gone", "label" => "Gone", "arrive" => { "x" => 0, "z" => 0 } } ]

      again = MapSummary.call(level { |b| b.thing(30001, 0, 1) }, wad_id: 2, lump: "MAP01", previous: first)
      assert_equal({ "text" => "Hello" }, again["objects"].first["sign"])
      assert_equal [ "lobby" ], again["portals"].map { it["to"] }, "a portal whose line is no longer an exit is dropped"
    end

    test "a map needs somewhere to start" do
      b = LevelBuilder.new(rows: [ ".." ], zones: { "." => ROOM })
      error = assert_raises(MapSummary::Invalid) { MapSummary.call(Level.parse(b.lumps("MAP01").drop(1).to_h), wad_id: 1, lump: "MAP01") }
      assert_equal "MAP01 has no player 1 start (thing 1), so there's nowhere to arrive.", error.message
    end
  end
end
