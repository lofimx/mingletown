module Doom
  # Map units to the framework's cells and back (pure): one cell is 64 map
  # units (a floor flat), counted from the map's top-left (+origin+: the
  # least x and the greatest y of its vertexes), with z growing south as in
  # the other worlds. As there, a whole number is a cell's middle (the
  # framework rounds to find your cell), so the 64-unit block at the
  # top-left runs from -0.5 to 0.5. Doom's angles (degrees anticlockwise
  # from east) become the framework's facing (radians; facing f walks
  # along (sin f, cos f)).
  class Units < Data.define(:origin_x, :origin_y)
    CELL = 64.0

    def self.for(level)
      bounds = level.bounds
      new(origin_x: bounds[:min_x], origin_y: bounds[:max_y])
    end

    def cell(x, y) = { "x" => ((x - origin_x) / CELL) - 0.5, "z" => ((origin_y - y) / CELL) - 0.5 }

    def map_units(cell_x, cell_z) = [ origin_x + ((cell_x + 0.5) * CELL), origin_y - ((cell_z + 0.5) * CELL) ]

    def self.facing(degrees)
      radians = ((degrees * Math::PI / 180) + (Math::PI / 2)) % (2 * Math::PI)
      radians > Math::PI ? radians - (2 * Math::PI) : radians
    end
  end
end
