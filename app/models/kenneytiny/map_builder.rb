module Kenneytiny
  # Small DSL for hand-authoring Kenney Tiny map_data (format: see Map).
  class MapBuilder
    def initialize(width:, height:)
      @width = width
      @height = height
      @ground = {}
      @objects = []
      @portals = []
    end

    # Covers every cell: with +tile+, or with whatever the block picks for (x, z).
    def fill_ground(tile = nil)
      @width.times { |x| @height.times { |z| ground(tile || yield(x, z), x, z) } }
    end

    def ground(tile, x, z)
      @ground[[ x, z ]] = { "tile" => tile, "x" => x, "z" => z }
    end

    # An object over the ground. It's drawn on the catalogue's layer for its
    # tile (Catalogue.layer) unless +layer+ says otherwise.
    def object(tile, x, z, blocks: true, layer: Catalogue.layer(tile))
      @objects << { "tile" => tile, "x" => x, "z" => z, "blocks" => blocks, "layer" => layer }
    end

    # Rows of tiles drawn top to bottom from (x, z), e.g. a house: roof, roof, wall.
    def block(x, z, rows, blocks: true)
      rows.each_with_index do |row, dz|
        row.each_with_index { |tile, dx| object(tile, x + dx, z + dz, blocks: blocks) }
      end
    end

    # A ring of +tile+ (or tiles picked per cell) around the map's edge.
    def border(tile = nil)
      @width.times { |x| [ 0, @height - 1 ].each { |z| object(tile || yield(x, z), x, z) } }
      (1...@height - 1).each { |z| [ 0, @width - 1 ].each { |x| object(tile || yield(x, z), x, z) } }
    end

    # A walkable portal (drawn with +tile+) to the map +to+, arriving at +arrive+ there.
    # A blocking object already on that cell (e.g. a wall) is replaced.
    def portal(x, z, to:, label:, arrive:, tile:)
      @objects.reject! { it["x"] == x && it["z"] == z && it["blocks"] }
      object(tile, x, z, blocks: false)
      @portals << { "x" => x, "z" => z, "to" => to, "label" => label, "arrive" => { "x" => arrive[0], "z" => arrive[1] } }
    end

    def build(spawn:)
      {
        "version" => 1, "width" => @width, "height" => @height,
        "spawn" => { "x" => spawn[0], "z" => spawn[1] },
        "ground" => @ground.values,
        "objects" => @objects,
        "portals" => @portals
      }
    end
  end
end
