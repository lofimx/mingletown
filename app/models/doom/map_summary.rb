module Doom
  # A Doom map's map_data (pure), from its Level, for the framework and the
  # client: {version, wad_id, lump, width, height, origin: {x, y},
  # spawn: {x, z, facing}, objects: [{thing, type, x, z, sign?}],
  # exits: [{line, x, z, arrive: {x, z}}], portals: [{line, x, z, to, label,
  # arrive}]}. Positions are cells (Units); width and height cover every
  # vertex. Objects are the things Mingle Town can use (Things), on their
  # cell. Exits are the exit lines; portals are the exits a
  # moderator gave a destination (map settings), whose arrive is a cell on
  # that destination. Signs and portals carry over from +previous+ (by thing
  # and line index) when the WAD or lump changes.
  module MapSummary
    class Invalid < StandardError; end

    EXIT_SPECIALS = [ 11, 51, 52, 124 ].freeze # S1 and W1 exits, normal and secret

    def self.call(level, wad_id:, lump:, previous: {})
      units = Units.for(level)
      bounds = level.bounds
      start = level.things.find { it.type == Things::PLAYER_START } or
        raise Invalid, "#{lump} has no player 1 start (thing 1), so there's nowhere to arrive."

      exits = exits(level, units)
      {
        "version" => 1, "wad_id" => wad_id, "lump" => lump,
        "width" => [ ((bounds[:max_x] - bounds[:min_x]) / Units::CELL).ceil, 1 ].max,
        "height" => [ ((bounds[:max_y] - bounds[:min_y]) / Units::CELL).ceil, 1 ].max,
        "origin" => { "x" => units.origin_x, "y" => units.origin_y },
        "spawn" => units.cell(start.x, start.y).merge("facing" => Units.facing(start.angle)),
        "objects" => objects(level, units, previous.fetch("objects", [])),
        "exits" => exits,
        "portals" => previous.fetch("portals", []).select { |p| exits.any? { it["line"] == p["line"] } }
      }
    end

    def self.objects(level, units, before)
      signs = before.to_h { [ it["thing"], it["sign"] ] }
      level.things.each_with_index.filter_map do |thing, i|
        next unless Things.get(thing.type)&.use

        cell = units.cell(thing.x, thing.y)
        { "thing" => i, "type" => thing.type, "x" => cell["x"].round, "z" => cell["z"].round, **({ "sign" => signs[i] } if signs[i]) }
      end
    end

    # Each exit line's cell, and the cell one step in front of it (its front
    # side faces the room you walk out of, so that's where you come back),
    # facing away from the exit.
    def self.exits(level, units)
      level.lines.each_with_index.filter_map do |line, i|
        next unless EXIT_SPECIALS.include?(line.special)

        mx, my = level.midpoint(line)
        a, b = level.vertexes[line.from], level.vertexes[line.to]
        length = Math.hypot(b.x - a.x, b.y - a.y)
        ahead = units.cell(mx + ((b.y - a.y) / length * Units::CELL / 2), my - ((b.x - a.x) / length * Units::CELL / 2))
        at = units.cell(mx - ((b.y - a.y) / length * Units::CELL / 2), my + ((b.x - a.x) / length * Units::CELL / 2))
        x, z, ax, az = at["x"].round, at["z"].round, ahead["x"].round, ahead["z"].round
        { "line" => i, "x" => x, "z" => z, "arrive" => { "x" => ax, "z" => az, "facing" => Math.atan2(ax - x, az - z) } }
      end
    end
    private_class_method :objects, :exits
  end
end
