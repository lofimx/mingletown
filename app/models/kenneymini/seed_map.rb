module Kenneymini
  # Builds the hand-authored starter map ("Plaza") until the map editor exists.
  #
  # map_data format (shared with the TypeScript MapData parser):
  #   { version, width, height, spawn: {x, z},
  #     ground:  [{pack, model, x, z, rot}],          # one per walkable cell
  #     objects: [{pack, model, x, z, rot, blocks}] } # rot = quarter turns
  class SeedMap
    WIDTH = 20
    HEIGHT = 14

    def self.plaza = new.build

    def initialize
      @ground = {}
      @objects = []
    end

    def build
      fill_ground("skate", "floor-concrete")
      room(x: 2..8, z: 2..6, pack: "shop", floor: "floor-wood", door_x: 5)
      room(x: 11..17, z: 2..6, pack: "arcade", floor: "floor", door_x: 14)
      furnish_shop
      furnish_arcade
      border_trees
      plaza_props

      {
        "version" => 1, "width" => WIDTH, "height" => HEIGHT,
        "spawn" => { "x" => 9, "z" => 9 },
        "ground" => @ground.values,
        "objects" => @objects
      }
    end

    private

    def fill_ground(pack, model)
      WIDTH.times { |x| HEIGHT.times { |z| ground(pack, model, x, z) } }
    end

    def ground(pack, model, x, z)
      @ground[[ x, z ]] = { "pack" => pack, "model" => model, "x" => x, "z" => z, "rot" => 0 }
    end

    def object(pack, model, x, z, rot: 0, blocks: true)
      @objects << { "pack" => pack, "model" => model, "x" => x, "z" => z, "rot" => rot, "blocks" => blocks }
    end

    # A walled room with a one-cell doorway in its bottom (south) wall.
    def room(x:, z:, pack:, floor:, door_x:)
      x.each { |cx| z.each { |cz| ground(pack, floor, cx, cz) } }
      x.each do |cx|
        object(pack, "wall", cx, z.first) unless corner?(cx, z.first, x, z)
        object(pack, "wall", cx, z.last) unless corner?(cx, z.last, x, z) || cx == door_x
      end
      z.each do |cz|
        object(pack, "wall", x.first, cz, rot: 1) unless corner?(x.first, cz, x, z)
        object(pack, "wall", x.last, cz, rot: 1) unless corner?(x.last, cz, x, z)
      end
      [ [ x.first, z.first ], [ x.last, z.first ], [ x.first, z.last ], [ x.last, z.last ] ].each do |cx, cz|
        object(pack, "column", cx, cz)
      end
    end

    def corner?(cx, cz, xs, zs) = [ xs.first, xs.last ].include?(cx) && [ zs.first, zs.last ].include?(cz)

    def furnish_shop
      object("shop", "display-fruit", 3, 3)
      object("shop", "display-bread", 4, 3)
      object("shop", "shelf-boxes", 7, 3, rot: 3)
      object("shop", "cash-register", 7, 5, rot: 3)
      object("shop", "display-flowers", 3, 5)
    end

    def furnish_arcade
      object("arcade", "arcade-machine", 12, 3)
      object("arcade", "arcade-machine", 13, 3)
      object("arcade", "pinball", 16, 3)
      object("arcade", "claw-machine", 16, 5, rot: 3)
      object("arcade", "vending-machine", 12, 5, rot: 1)
    end

    def border_trees
      WIDTH.times do |x|
        object("forest", "tree", x, 0)
        object("forest", "tree-high", x, HEIGHT - 1) if x.even?
        object("forest", "tree", x, HEIGHT - 1) if x.odd?
      end
      (1...(HEIGHT - 1)).each do |z|
        object("forest", "tree", 0, z)
        object("forest", "tree", WIDTH - 1, z)
      end
    end

    def plaza_props
      object("skate", "bench", 4, 10)
      object("skate", "bench", 15, 10)
      object("forest", "plant", 7, 9, blocks: false)
      object("forest", "plant", 12, 9, blocks: false)
      object("dungeon", "barrel", 2, 11)
      object("forest", "tent", 17, 11, rot: 3)
    end
  end
end
