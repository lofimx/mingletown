module Doom
  # Builds a Doom map from rows of characters, one per 64-unit cell (pure;
  # for the office WAD and tests). Each character names a Zone: a kind of
  # floor (heights, flats, light, wall texture); a space (or a character with
  # no zone) is solid. Every connected patch of one character becomes its own
  # sector, so each door opens alone. Lines go where zones meet: one-sided
  # walls against solid cells, two-sided lines between zones, merged where
  # they continue in a straight line. Doors' faces open them (DR door), and
  # the lines into exit alcoves are walk-over exits (Mingle Town's portals).
  # Row 0 is the north edge; cell (cx, cz)'s top-left corner is (64cx, -64cz).
  class LevelBuilder
    CELL = 64
    DOOR_SPECIAL = 1 # DR: open on use, close after a wait
    EXIT_SPECIAL = 52 # W1: walk over to exit

    Zone = Data.define(:floor, :ceiling, :floor_flat, :ceiling_flat, :light, :wall, :kind, :face) do
      def initialize(floor:, ceiling:, floor_flat:, ceiling_flat:, light:, wall:, kind: :room, face: nil)
        super
      end

      def door? = kind == :door

      def exit? = kind == :exit
    end

    SIDES = { north: [ 0, -1 ], south: [ 0, 1 ], west: [ -1, 0 ], east: [ 1, 0 ] }.freeze

    def initialize(rows:, zones:)
      @rows = rows
      @zones = zones
      @things = []
      @walls = {}
    end

    # A thing of DoomEd +type+ in the middle of cell (cx, cz), facing +angle+ degrees.
    def thing(type, cx, cz, angle: 90, flags: 7)
      @things << [ (cx * CELL) + (CELL / 2), -((cz * CELL) + (CELL / 2)), angle, type, flags ]
    end

    # Paints the wall on +side+ (:north, :south, :east or :west) of cell (cx, cz) with +texture+.
    def wall(cx, cz, side, texture)
      @walls[[ cx, cz, side ]] = texture
    end

    # The map's lumps: [[marker, ""], ["THINGS", ...], ...], ready for WadFile.write.
    def lumps(marker)
      sectors = sector_ids
      @sector_zones = sectors[:list]
      edges = merge(unit_edges(sectors))
      vertexes = {}
      vertex = ->(x, y) { vertexes[[ x, y ]] ||= vertexes.size }
      sides = []
      lines = edges.map do |e|
        front = side(e, e[:front], e[:back], sides)
        back = e[:back] && side(e, e[:back], e[:front], sides)
        [ vertex.(*e[:a]), vertex.(*e[:b]), e[:flags], e[:special], 0, front, back || Level::NO_SIDE ]
      end
      sector_records = sectors[:list].map do |char|
        z = @zones.fetch(char)
        [ z.floor, z.ceiling, z.floor_flat, z.ceiling_flat, z.light, 0, 0 ].pack("s<s<a8a8s<s<s<")
      end
      [
        [ marker, "" ],
        [ "THINGS", @things.map { it.pack("s<s<s<S<S<") }.join ],
        [ "LINEDEFS", lines.map { it.pack("S<S<S<S<S<S<S<") }.join ],
        [ "SIDEDEFS", sides.join ],
        [ "VERTEXES", vertexes.keys.map { it.pack("s<s<") }.join ],
        [ "SECTORS", sector_records.join ]
      ]
    end

    private

    def zone_char(cx, cz)
      return nil if cx.negative? || cz.negative?

      char = @rows[cz]&.[](cx)
      char if char && @zones.key?(char)
    end

    # {cell => sector index} and the zone character of each sector (:list), by flood fill.
    def sector_ids
      ids = {}
      list = []
      @rows.each_with_index do |row, cz|
        row.length.times do |cx|
          char = zone_char(cx, cz)
          next if char.nil? || ids.key?([ cx, cz ])

          id = list.size
          list << char
          stack = [ [ cx, cz ] ]
          until stack.empty?
            x, z = stack.pop
            next if ids.key?([ x, z ]) || zone_char(x, z) != char

            ids[[ x, z ]] = id
            SIDES.each_value { |dx, dz| stack << [ x + dx, z + dz ] }
          end
        end
      end
      { cells: ids, list: list }
    end

    # One edge per cell side where two different sectors (or a sector and solid) meet.
    def unit_edges(sectors)
      cells = sectors[:cells]
      cells.flat_map do |(cx, cz), id|
        SIDES.filter_map do |side, (dx, dz)|
          other = cells[[ cx + dx, cz + dz ]]
          next if other == id
          next if other && !owns_edge?(id, other, sectors) # each shared edge once, from its front

          edge(cx, cz, side, id, other)
        end
      end
    end

    # Which sector is in front of a two-sided line: never a door or exit
    # (their faces are used, or crossed, from the room); otherwise the lower id.
    def owns_edge?(id, other, sectors)
      mine, theirs = @zones.fetch(sectors[:list][id]), @zones.fetch(sectors[:list][other])
      return !(mine.door? || mine.exit?) if (mine.door? || mine.exit?) != (theirs.door? || theirs.exit?)

      id < other
    end

    def edge(cx, cz, side, front, back)
      x0, x1 = cx * CELL, (cx + 1) * CELL
      y0, y1 = -cz * CELL, -(cz + 1) * CELL
      # Walk each side so the cell is on the right: north eastward, east southward, ...
      a, b = { north: [ [ x0, y0 ], [ x1, y0 ] ], east: [ [ x1, y0 ], [ x1, y1 ] ],
               south: [ [ x1, y1 ], [ x0, y1 ] ], west: [ [ x0, y1 ], [ x0, y0 ] ] }.fetch(side)
      { a:, b:, front:, back:, texture: @walls[[ cx, cz, side ]], side: side }
    end

    # Joins edges that continue each other in a straight line with the same
    # sectors and paint, then gives each line its flags and special.
    def merge(edges)
      edges.group_by { [ it[:side], it[:front], it[:back], it[:texture] ] }.flat_map do |_, group|
        by_start = group.to_h { [ it[:a], it ] }
        starts = group.reject { |e| group.any? { it[:b] == e[:a] } }
        starts.map do |first|
          last = first
          last = by_start[last[:b]] while by_start.key?(last[:b])
          first.merge(b: last[:b])
        end
      end.sort_by { [ it[:a][1] * -1, it[:a][0], it[:side].to_s ] }.map { it.merge(**line_kind(it)) }
    end

    def line_kind(edge)
      return { flags: Level::BLOCKING | (door?(edge[:front]) ? Level::LOWER_UNPEGGED : 0), special: 0 } unless edge[:back]

      back = zone_of(edge[:back])
      special = if back.door? then DOOR_SPECIAL
      elsif back.exit? then EXIT_SPECIAL
      else 0
      end
      { flags: Level::TWO_SIDED, special: special }
    end

    def zone_of(sector) = @zones.fetch(@sector_zones[sector])

    def door?(sector) = zone_of(sector).door?

    # A sidedef for +sector+ facing +other+ (nil: a one-sided wall).
    def side(edge, sector, other, sides)
      zone = zone_of(sector)
      upper = lower = middle = "-"
      if other.nil?
        middle = edge[:texture] || zone.wall
      else
        # What shows above or below the opening belongs to the far side: a
        # counter's front, a lowered ceiling's edge, a door's face.
        beyond = zone_of(other)
        upper = beyond.door? ? beyond.face : (edge[:texture] || beyond.wall)
        lower = edge[:texture] || beyond.wall
      end
      sides << [ 0, 0, upper, lower, middle, sector ].pack("s<s<a8a8a8S<")
      sides.size - 1
    end
  end
end
