require "test_helper"

module Doom
  class WadFileTest < ActiveSupport::TestCase
    MAP_LUMPS = %w[ THINGS LINEDEFS SIDEDEFS VERTEXES SECTORS ].freeze

    def map_lumps(marker) = [ [ marker, "" ], *MAP_LUMPS.map { [ it, "x" * 4 ] } ]

    test "writes and reads back lumps, in order, with their kind" do
      bytes = WadFile.write("PWAD", [ [ "PLAYPAL", "abc" ], [ "F_START", "" ], [ "FLAT1", "z" * 4096 ] ])
      wad = WadFile.parse(bytes)

      assert_equal "PWAD", wad.kind
      assert_equal %w[ PLAYPAL F_START FLAT1 ], wad.lumps.map(&:name)
      assert_equal "abc", wad.lump("PLAYPAL")
      assert_equal 4096, wad.lump("FLAT1").bytesize
      assert_nil wad.lump("NOPE")
    end

    test "the last lump with a name wins, as when a PWAD loads over an IWAD" do
      wad = WadFile.parse(WadFile.write("PWAD", [ [ "A", "1" ], [ "A", "2" ] ]))
      assert_equal "2", wad.lump("A")
    end

    test "finds maps: a marker followed by the map lumps, in either naming scheme or any name" do
      wad = WadFile.parse(WadFile.write("PWAD", [ *map_lumps("MAP01"), [ "TITLEPIC", "" ], *map_lumps("E1M1"), *map_lumps("LOBBY") ]))

      assert_equal %w[ MAP01 E1M1 LOBBY ], wad.maps
      assert_equal MAP_LUMPS, wad.map_lumps("E1M1").keys
      assert_nil wad.map_lumps("MAP02")
    end

    test "map lumps end at the next lump that isn't one, and BLOCKMAP and the rest are kept" do
      wad = WadFile.parse(WadFile.write("PWAD", [ *map_lumps("MAP01"), [ "NODES", "n" ], [ "BLOCKMAP", "b" ], [ "DEMO1", "d" ] ]))
      assert_equal [ *MAP_LUMPS, "NODES", "BLOCKMAP" ], wad.map_lumps("MAP01").keys
    end

    test "Hexen and UDMF maps are found but marked, so they can be refused" do
      wad = WadFile.parse(WadFile.write("PWAD", [ *map_lumps("MAP01"), [ "BEHAVIOR", "" ], [ "MAP02", "" ], [ "TEXTMAP", "x" ], [ "ENDMAP", "" ] ]))
      assert_equal %w[ MAP01 MAP02 ], wad.maps
      assert_equal "Hexen", wad.format("MAP01")
      assert_equal "UDMF", wad.format("MAP02")
      assert_equal "Doom", WadFile.parse(WadFile.write("PWAD", map_lumps("MAP01"))).format("MAP01")
    end

    test "refuses what isn't a WAD, and WADs whose directory points past the end" do
      assert_raises(WadFile::Invalid) { WadFile.parse("") }
      assert_raises(WadFile::Invalid) { WadFile.parse("ZWAD" + [ 0, 12 ].pack("l<l<")) }

      bytes = WadFile.write("PWAD", [ [ "A", "hello" ] ])
      assert_raises(WadFile::Invalid) { WadFile.parse(bytes.byteslice(0, bytes.bytesize - 4)) } # the directory's cut off

      lying = bytes.dup
      directory = bytes.unpack1("l<", offset: 8)
      lying[directory + 4, 4] = [ 1_000 ].pack("l<") # lump A's size says 1000 bytes
      error = assert_raises(WadFile::Invalid) { WadFile.parse(lying) }
      assert_match(/past the end/, error.message)
    end

    test "the message says what was wrong in plain words" do
      error = assert_raises(WadFile::Invalid) { WadFile.parse("hello world, not a wad") }
      assert_equal "This isn't a WAD file (it should start with IWAD or PWAD).", error.message
    end
  end
end
