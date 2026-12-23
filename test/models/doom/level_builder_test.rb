require "test_helper"

module Doom
  class LevelBuilderTest < ActiveSupport::TestCase
    ROOM = LevelBuilder::Zone.new(floor: 0, ceiling: 128, floor_flat: "CARPET", ceiling_flat: "CEIL", light: 192, wall: "WALL")
    DOOR = LevelBuilder::Zone.new(floor: 0, ceiling: 0, floor_flat: "CARPET", ceiling_flat: "CEIL", light: 192, wall: "TRACK", kind: :door, face: "DOOR")
    EXIT = LevelBuilder::Zone.new(floor: 0, ceiling: 128, floor_flat: "CARPET", ceiling_flat: "CEIL", light: 192, wall: "LIFT", kind: :exit)

    def level(rows, zones = { "." => ROOM, "D" => DOOR, "E" => EXIT }, &block)
      builder = LevelBuilder.new(rows:, zones:)
      block&.call(builder)
      Level.parse(builder.lumps("MAP01").drop(1).to_h)
    end

    test "a one-cell room: four one-sided, blocking walls facing in, one sector" do
      l = level([ "." ])

      assert_equal 1, l.sectors.size
      assert_equal 4, l.lines.size
      assert l.lines.all? { !it.two_sided? && it.flags & Level::BLOCKING != 0 }
      assert_equal %w[ WALL ] * 4, l.lines.map { l.sides[it.front].middle }
      # The front (right-hand) side of every wall faces the room's centre (32, -32).
      l.lines.each do |line|
        a, b = l.vertexes[line.from], l.vertexes[line.to]
        right = [ b.y - a.y, a.x - b.x ]
        mid = l.midpoint(line)
        assert_operator (right[0] * (32 - mid[0])) + (right[1] * (-32 - mid[1])), :>, 0, "wall #{a} → #{b} faces out"
      end
    end

    test "walls along a straight edge merge into one line" do
      l = level([ "....", "...." ])
      assert_equal 4, l.lines.size
      assert_equal [ 0, 256, -128, 0 ], l.bounds.values_at(:min_x, :max_x, :min_y, :max_y)
    end

    test "a door between two rooms: each room and the door are their own sectors, and the faces open the door" do
      l = level([ ".D." ])

      assert_equal 3, l.sectors.size
      faces = l.lines.select(&:two_sided?)
      assert_equal 2, faces.size
      assert faces.all? { it.special == LevelBuilder::DOOR_SPECIAL }
      assert faces.all? { l.back_sector(it).ceiling.zero? }, "the door is behind each face"
      assert faces.all? { l.sides[it.front].upper == "DOOR" }
      tracks = l.lines.reject(&:two_sided?).select { l.sides[it.front].middle == "TRACK" }
      assert_equal 2, tracks.size
      assert tracks.all? { it.flags & Level::LOWER_UNPEGGED != 0 }
    end

    test "two doors are separate sectors, so each opens alone" do
      l = level([ ".D.D." ])
      doors = l.lines.select(&:two_sided?).map { l.sides[it.back].sector }.uniq
      assert_equal 2, doors.size
    end

    test "an exit alcove: the line into it is a walk-over exit, crossed from the room" do
      l = level([ "..E" ])
      exit = l.lines.find(&:two_sided?)
      assert_equal LevelBuilder::EXIT_SPECIAL, exit.special
      assert_equal 128, l.front_sector(exit).ceiling
      assert_equal [ 128.0, -32.0 ], l.midpoint(exit)
    end

    test "things stand in their cell's middle; wall overrides paint one cell's side" do
      l = level([ "..", ".." ]) do |b|
        b.thing(1, 1, 0, angle: 270)
        b.wall(0, 0, :north, "WHITEBD")
      end

      assert_equal [ [ 96, -32, 270, 1 ] ], l.things.map { [ it.x, it.y, it.angle, it.type ] }
      painted = l.lines.select { l.sides[it.front].middle == "WHITEBD" }
      assert_equal 1, painted.size
      assert_equal [ 32.0, 0.0 ], l.midpoint(painted.first)
    end

    test "rows may be ragged; spaces are solid" do
      l = level([ "..", ". " ])
      assert_equal 1, l.sectors.size
      assert_equal 6, l.lines.size # an L-shaped room
    end

    test "above and below an opening is the far side's wall: from the room you see a counter's front" do
      counter = LevelBuilder::Zone.new(floor: 40, ceiling: 128, floor_flat: "T", ceiling_flat: "C", light: 160, wall: "COUNTER")
      room = LevelBuilder::Zone.new(floor: 0, ceiling: 128, floor_flat: "F", ceiling_flat: "C", light: 160, wall: "WALL")
      l = Level.parse(LevelBuilder.new(rows: [ ".k" ], zones: { "." => room, "k" => counter }).lumps("MAP01").drop(1).to_h)

      line = l.lines.find(&:two_sided?)
      assert_equal "COUNTER", l.sides[line.front].lower
      assert_equal "WALL", l.sides[line.back].lower
    end
  end
end
