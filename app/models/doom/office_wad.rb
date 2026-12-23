module Doom
  # Mingle Town's office.wad (pure): OfficeArt's textures, flats and
  # sprites, and the town's maps, built with LevelBuilder. A PWAD that sits
  # on top of freedoom.wad: its textures come from its own PNAMES and
  # TEXTURE1, its patches, flats and sprites from the PP_, FF_ and SS_
  # sections. `bin/rails doom:build` writes it to public/doom/assets.
  #
  #   MAP01 Lobby: reception (Robin), the supply store (a clerk), a notice
  #         stand, and lifts to the other two
  #   MAP02 Open Plan: desks, drawers, filing cabinets, a supply cupboard, a
  #         safe, and a kitchen behind a door
  #   MAP03 Boardroom: one long table
  #   MAP04 Empty: one room (the Empty template)
  module OfficeWad
    MAPS = { "MAP01" => "Lobby", "MAP02" => "Open Plan", "MAP03" => "Boardroom", "MAP04" => "Empty" }.freeze

    def self.build(palette)
      lumps = MAPS.keys.flat_map { send(:"#{it.downcase}").lumps(it) }
      walls = OfficeArt::WALLS.to_h { [ it, picture(OfficeArt.wall(it), palette) ] }
      lumps << [ "PNAMES", [ walls.size ].pack("l<") + walls.keys.map { [ it ].pack("a8") }.join ]
      lumps << [ "TEXTURE1", texture1(walls) ]
      lumps += [ [ "PP_START", "" ], *walls.map { |name, pic| [ name, pic.encode ] }, [ "PP_END", "" ] ]
      lumps += [ [ "FF_START", "" ], *OfficeArt::FLATS.map { [ it, flat(OfficeArt.flat(it), palette) ] }, [ "FF_END", "" ] ]
      lumps += [ [ "SS_START", "" ], *OfficeArt::SPRITES.map { [ "#{it}A0", picture(OfficeArt.sprite(it), palette, sprite: true).encode ] }, [ "SS_END", "" ] ]
      WadFile.write("PWAD", lumps)
    end

    # A sprite stands on its bottom row, centred on its thing.
    def self.picture(raster, palette, sprite: false)
      Picture.new(width: raster.width, height: raster.height, left: sprite ? raster.width / 2 : 0, top: sprite ? raster.height - 2 : 0,
        pixels: raster.indices(palette))
    end

    def self.flat(raster, palette) = raster.indices(palette).map { it || 0 }.pack("C*")

    # One texture per patch, the same name for both.
    def self.texture1(walls)
      entries = walls.each_with_index.map do |(name, pic), i|
        [ name, 0, pic.width, pic.height, 0, 1 ].pack("a8l<s<s<l<s<") + [ 0, 0, i, 1, 0 ].pack("s<s<s<s<s<")
      end
      offset = 4 + (entries.size * 4)
      offsets = entries.map { |e| offset.tap { offset += e.bytesize } }
      [ entries.size ].pack("l<") + offsets.pack("l<*") + entries.join
    end
    private_class_method :picture, :flat, :texture1

    def self.zone(floor_flat, wall, floor: 0, ceiling: 128, ceiling_flat: "OCEIL1", light: 176, **rest)
      LevelBuilder::Zone.new(floor:, ceiling:, floor_flat:, ceiling_flat:, light:, wall:, **rest)
    end

    def self.lit(zone) = zone.with(ceiling_flat: "OCEIL2", light: 208)

    LIFT = zone("OLINO1", "OWALL2", ceiling: 112, light: 160, kind: :exit)
    DOOR = zone("OLINO1", "OTRAK1", ceiling: 0, kind: :door, face: "ODOOR1")

    module Thing
      START = 1
      SIGN = 30001
      DRAWER = 30002
      CABINET = 30003
      CUPBOARD = 30004
      SAFE = 30005
      CLERK = 30006
      ROBIN = 30007
      DESK = 30020
      CHAIR = 30021
      PLANT = 30022
      COOLER = 30023
      COFFEE = 30024
    end

    def self.map01
      floor = zone("OLINO1", "OWALL1")
      b = LevelBuilder.new(rows: [
        "  EE      FF  ",
        "..............",
        ".l....l....l..",
        "..............",
        ".....kkkk.....",
        "..............",
        ".l....l.....k.",
        "............k.",
        "..............",
        ".............."
      ], zones: { "." => floor, "l" => lit(floor), "E" => LIFT, "F" => LIFT, "k" => zone("OTABL1", "OCNTR1", floor: 28) })
      [ 2, 3, 10, 11 ].each { b.wall(it, 0, :north, "OLIFT1") }
      [ 2, 3, 6, 7 ].each { b.wall(0, it, :west, "OWIND1") }
      b.wall(13, 2, :east, "ONOTE1")
      b.wall(13, 4, :east, "OPOST1")
      [ 6, 7 ].each { b.wall(it, 9, :south, "OGLAS1") }
      [ 10, 11 ].each { b.wall(it, 9, :south, "OBOOK1") }
      b.thing(Thing::START, 6, 8, angle: 90)
      b.thing(Thing::ROBIN, 6, 3, angle: 270)
      b.thing(Thing::CLERK, 13, 6, angle: 180)
      b.thing(Thing::SIGN, 10, 3, angle: 270)
      b.thing(Thing::COOLER, 0, 5, angle: 0)
      b.thing(Thing::COFFEE, 13, 1, angle: 180)
      [ [ 0, 9 ], [ 13, 9 ], [ 0, 1 ] ].each { |x, z| b.thing(Thing::PLANT, x, z) }
      b
    end

    def self.map02
      floor = zone("OCARP1", "OWALL1")
      kitchen = zone("OLINO1", "OKTCH1", ceiling_flat: "OCEIL2", light: 208)
      b = LevelBuilder.new(rows: [
        "............ tttt",
        ".l...l...l.. tttt",
        "............Dtttt",
        "............ tttt",
        ".l...l...l.. tttt",
        "............",
        "............",
        ".l...l...l..",
        "............",
        "    EE"
      ], zones: { "." => floor, "l" => lit(floor), "t" => kitchen, "D" => DOOR, "E" => LIFT })
      [ 4, 5 ].each { b.wall(it, 9, :south, "OLIFT1") }
      [ 2, 4, 6, 8 ].each { b.wall(it, 0, :north, "OWIND1") }
      b.wall(0, 3, :west, "OWHIT1")
      b.wall(0, 6, :west, "ONOTE1")
      b.wall(16, 2, :east, "OPOST1")
      b.thing(Thing::START, 4, 8, angle: 90)
      [ [ 2, 2 ], [ 3, 2 ], [ 6, 2 ], [ 7, 2 ], [ 2, 5 ], [ 3, 5 ], [ 6, 5 ], [ 7, 5 ] ].each do |x, z|
        b.thing(Thing::DESK, x, z, angle: 270)
        b.thing(Thing::CHAIR, x, z + 1, angle: 90)
      end
      b.thing(Thing::DRAWER, 4, 2)
      b.thing(Thing::DRAWER, 8, 5)
      b.thing(Thing::CABINET, 11, 6)
      b.thing(Thing::CABINET, 11, 7)
      b.thing(Thing::CUPBOARD, 0, 8)
      b.thing(Thing::SAFE, 11, 8)
      b.thing(Thing::PLANT, 0, 0)
      b.thing(Thing::PLANT, 9, 8)
      b.thing(Thing::COFFEE, 16, 0)
      b.thing(Thing::COOLER, 13, 0)
      b.thing(Thing::SIGN, 13, 4, angle: 90)
      b
    end

    def self.map03
      floor = zone("OCARP2", "OWALL1")
      b = LevelBuilder.new(rows: [
        "..........",
        ".l......l.",
        "..TTTTTT..",
        "..TTTTTT..",
        ".l......l.",
        "..........",
        "    EE"
      ], zones: { "." => floor, "l" => lit(floor), "T" => zone("OTABL1", "OWOOD2", floor: 28), "E" => LIFT })
      [ 4, 5 ].each { b.wall(it, 6, :south, "OLIFT1") }
      (3..6).each { b.wall(it, 0, :north, "OBOOK1") }
      [ 2, 3 ].each { b.wall(0, it, :west, "OWHIT1") }
      (1..4).each { b.wall(9, it, :east, "OWIND1") }
      [ 1, 2, 7, 8 ].each { b.wall(it, 5, :south, "OGLAS1") }
      b.thing(Thing::START, 4, 5, angle: 90)
      (2..7).each do |x|
        b.thing(Thing::CHAIR, x, 1, angle: 270)
        b.thing(Thing::CHAIR, x, 4, angle: 90)
      end
      b.thing(Thing::PLANT, 0, 0)
      b.thing(Thing::PLANT, 9, 0)
      b.thing(Thing::COFFEE, 0, 5, angle: 0)
      b
    end

    def self.map04
      floor = zone("OCARP3", "OWALL1")
      b = LevelBuilder.new(rows: [
        "........",
        "........",
        "..l..l..",
        "........",
        "........",
        "..l..l..",
        "........",
        "........"
      ], zones: { "." => floor, "l" => lit(floor) })
      b.wall(0, 3, :west, "OWIND1")
      b.wall(7, 3, :east, "OWIND1")
      b.thing(Thing::START, 3, 6, angle: 90)
      b.thing(Thing::PLANT, 0, 0)
      b.thing(Thing::PLANT, 7, 0)
      b
    end
    private_class_method :zone, :lit, :map01, :map02, :map03, :map04
  end
end
