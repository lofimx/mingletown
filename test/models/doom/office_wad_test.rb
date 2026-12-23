require "test_helper"

module Doom
  class OfficeWadTest < ActiveSupport::TestCase
    setup do
      @palette = Palette.from_playpal(WadFile.parse(File.binread(Rails.root.join("public/doom/assets/freedoom.wad"))).lump("PLAYPAL"))
      @wad = WadFile.parse(OfficeWad.build(@palette))
    end

    test "is the same as the committed office.wad (run bin/rails doom:build after changing the art or maps)" do
      assert_equal File.binread(Rails.root.join("public/doom/assets/office.wad")), WadFile.write(@wad.kind, @wad.lumps.map { [ it.name, it.data ] })
    end

    test "four maps, each with somewhere to start, using only textures and flats office.wad defines" do
      assert_equal OfficeWad::MAPS.keys, @wad.maps
      textures = Textures.names(@wad.lump("TEXTURE1"))
      flats = lumps_between("FF_START", "FF_END")

      @wad.maps.each do |name|
        level = Level.parse(@wad.map_lumps(name))
        MapSummary.call(level, wad_id: 1, lump: name)
        used = level.sides.flat_map { [ it.upper, it.lower, it.middle ] }.uniq - [ "-" ]
        assert_empty used - textures, name
        assert_empty level.sectors.flat_map { [ it.floor_flat, it.ceiling_flat ] }.uniq - flats, name
      end
    end

    test "the Lobby counter is too high to step onto, but low enough to see Robin from the waist up" do
      lobby = Level.parse(@wad.map_lumps("MAP01"))
      counter = lobby.sectors.find { it.floor_flat == "OTABL1" }
      assert_operator counter.floor, :>, 24, "Doom steps up 24 units"
      assert_operator counter.floor, :<=, 28, "a person is 56 units tall: at least half of Robin shows"
    end

    test "every office thing's sprite is in office.wad, and every patch decodes" do
      sprites = lumps_between("SS_START", "SS_END")
      Things::ALL.values.select { it.type >= 30000 && it.sprite != "PLAY" }.each { assert_includes sprites, "#{it.sprite}A0" }
      lumps_between("PP_START", "PP_END").each { Picture.decode(@wad.lump(it)) }
    end

    test "the lobby's lifts are exits, and the open plan's kitchen has a door" do
      lobby = MapSummary.call(Level.parse(@wad.map_lumps("MAP01")), wad_id: 1, lump: "MAP01")
      assert_equal 2, lobby["exits"].size
      assert_equal 2, Level.parse(@wad.map_lumps("MAP02")).lines.count { it.special == LevelBuilder::DOOR_SPECIAL }, "it opens from either side"
    end

    private

    def lumps_between(from, to)
      names = @wad.lumps.map(&:name)
      names[(names.index(from) + 1)...names.index(to)]
    end
  end
end
