module Kenneymini
  # Small DSL for hand-authoring map_data until the map editor exists.
  #
  # map_data format (shared with the TypeScript MapData parser):
  #   { version, width, height, spawn: {x, z},
  #     ground:  [{pack, model, x, z, rot}],          # one per walkable cell
  #     objects: [{pack, model, x, z, rot, blocks}],  # rot = quarter turns
  #     portals: [{x, z, to, label, arrive: {x, z}}] } # to = target map slug;
  #                                                     # arrive = where you appear there
  class MapBuilder
    def initialize(width:, height:)
      @width = width
      @height = height
      @ground = {}
      @objects = []
      @portals = []
    end

    def fill_ground(pack, model)
      @width.times { |x| @height.times { |z| ground(pack, model, x, z) } }
    end

    def ground(pack, model, x, z)
      @ground[[ x, z ]] = { "pack" => pack, "model" => model, "x" => x, "z" => z, "rot" => 0 }
    end

    # +sign+: what a sign or a character to talk to says (see Framework::MapValidator#with_sign).
    def object(pack, model, x, z, rot: 0, blocks: true, sign: nil)
      @objects << { "pack" => pack, "model" => model, "x" => x, "z" => z, "rot" => rot, "blocks" => blocks, **({ "sign" => sign } if sign) }
    end

    def portal(x, z, to:, label:, arrive:, pack: "dungeon", model: "gate", rot: 0)
      object(pack, model, x, z, rot: rot, blocks: false)
      @portals << { "x" => x, "z" => z, "to" => to, "label" => label, "arrive" => { "x" => arrive[0], "z" => arrive[1] } }
    end

    # A walled room with a one-cell gap (+door_x+) in its bottom (south) wall.
    def room(x:, z:, pack:, floor:, door_x:, wall: "wall", corner: "column")
      x.each { |cx| z.each { |cz| ground(pack, floor, cx, cz) } }
      x.each do |cx|
        object(pack, wall, cx, z.first) unless corner?(cx, z.first, x, z)
        object(pack, wall, cx, z.last) unless corner?(cx, z.last, x, z) || cx == door_x
      end
      z.each do |cz|
        object(pack, wall, x.first, cz, rot: 1) unless corner?(x.first, cz, x, z)
        object(pack, wall, x.last, cz, rot: 1) unless corner?(x.last, cz, x, z)
      end
      [ [ x.first, z.first ], [ x.last, z.first ], [ x.first, z.last ], [ x.last, z.last ] ].each do |cx, cz|
        object(pack, corner, cx, cz)
      end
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

    private

    def corner?(cx, cz, xs, zs) = [ xs.first, xs.last ].include?(cx) && [ zs.first, zs.last ].include?(cz)
  end
end
