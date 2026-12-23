module Doom
  # One map's geometry and things, read from its lumps (pure): VERTEXES
  # (x, y), LINEDEFS (from, to, flags, special, tag, front side, back side),
  # SIDEDEFS (offsets, upper, lower and middle textures, sector), SECTORS
  # (floor and ceiling heights and flats, light, special, tag) and THINGS
  # (x, y, angle in degrees, type, flags). Map units; y is north.
  class Level
    class Invalid < StandardError; end

    Vertex = Data.define(:x, :y)
    Line = Data.define(:from, :to, :flags, :special, :tag, :front, :back) do
      def two_sided? = !back.nil?
    end
    Side = Data.define(:x_offset, :y_offset, :upper, :lower, :middle, :sector)
    Sector = Data.define(:floor, :ceiling, :floor_flat, :ceiling_flat, :light, :special, :tag)
    Thing = Data.define(:x, :y, :angle, :type, :flags)

    NO_SIDE = 0xFFFF
    # Line flags.
    BLOCKING = 1
    TWO_SIDED = 4
    UPPER_UNPEGGED = 8
    LOWER_UNPEGGED = 16

    attr_reader :vertexes, :lines, :sides, :sectors, :things

    def self.parse(lumps)
      vertexes = records(lumps, "VERTEXES", 4, "s<s<") { |x, y| Vertex.new(x:, y:) }
      sectors = records(lumps, "SECTORS", 26, "s<s<Z8Z8s<s<s<") do |floor, ceiling, floor_flat, ceiling_flat, light, special, tag|
        Sector.new(floor:, ceiling:, floor_flat: floor_flat.upcase, ceiling_flat: ceiling_flat.upcase, light:, special:, tag:)
      end
      sides = records(lumps, "SIDEDEFS", 30, "s<s<Z8Z8Z8S<") do |x_offset, y_offset, upper, lower, middle, sector|
        raise Invalid, "A sidedef points at sector #{sector}, which doesn't exist." if sector >= sectors.size

        Side.new(x_offset:, y_offset:, upper: upper.upcase, lower: lower.upcase, middle: middle.upcase, sector:)
      end
      lines = records(lumps, "LINEDEFS", 14, "S<S<S<S<S<S<S<") do |from, to, flags, special, tag, front, back|
        raise Invalid, "A linedef points at a vertex that doesn't exist." if from >= vertexes.size || to >= vertexes.size
        raise Invalid, "A linedef has no front side." if front == NO_SIDE || front >= sides.size

        back = nil if back == NO_SIDE || back >= sides.size
        Line.new(from:, to:, flags:, special:, tag:, front:, back:)
      end
      things = records(lumps, "THINGS", 10, "s<s<s<S<S<") { |x, y, angle, type, flags| Thing.new(x:, y:, angle:, type:, flags:) }
      raise Invalid, "This map has no walls." if lines.empty?

      new(vertexes:, lines:, sides:, sectors:, things:)
    end

    def self.records(lumps, name, size, format, &block)
      data = lumps.fetch(name) { raise Invalid, "This map has no #{name} lump." }.b
      raise Invalid, "This map's #{name} lump is the wrong size." unless (data.bytesize % size).zero?

      Array.new(data.bytesize / size) { |i| block.call(*data.unpack(format, offset: i * size)) }
    end
    private_class_method :records

    def initialize(vertexes:, lines:, sides:, sectors:, things:)
      @vertexes, @lines, @sides, @sectors, @things = vertexes.freeze, lines.freeze, sides.freeze, sectors.freeze, things.freeze
    end

    # The vertexes' extent: {min_x:, max_x:, min_y:, max_y:}.
    def bounds
      xs = vertexes.map(&:x)
      ys = vertexes.map(&:y)
      { min_x: xs.min, max_x: xs.max, min_y: ys.min, max_y: ys.max }
    end

    # A line's midpoint, in map units.
    def midpoint(line)
      a, b = vertexes[line.from], vertexes[line.to]
      [ (a.x + b.x) / 2.0, (a.y + b.y) / 2.0 ]
    end

    def front_sector(line) = sectors[sides[line.front].sector]

    def back_sector(line) = line.back && sectors[sides[line.back].sector]
  end
end
