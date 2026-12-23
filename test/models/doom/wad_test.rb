require "test_helper"

module Doom
  class WadTest < ActiveSupport::TestCase
    setup do
      @space = Space.create!(name: "Test", slug: "wad-test", visibility: "public", created_by: "x", created_by_key: "x")
    end

    def upload(bytes, filename: "mine.wad") = Wad.from_upload(@space, StringIO.new(bytes), filename:, uploaded_by: "Steven")

    test "an upload keeps the file (Active Storage) and what's in it" do
      wad = upload(File.binread(Wad::OFFICE), filename: "My Office.wad")
      assert wad.save, wad.errors.full_messages.inspect
      assert_equal [ "My Office", "PWAD" ], [ wad.name, wad.kind ]
      assert_equal %w[ MAP01 MAP02 MAP03 MAP04 ], wad.playable_maps
      assert_equal File.size(Wad::OFFICE), wad.reload.byte_size
      assert_equal File.size(Wad::OFFICE), @space.wad_bytes
      assert_equal 10, wad.level("MAP01").sectors.size
    end

    test "something that isn't a WAD, or has no map we can use, is refused and saves nothing" do
      wad = upload("hello")
      assert_not wad.save
      assert_equal [ "This isn't a WAD file (it should start with IWAD or PWAD)." ], wad.errors.full_messages
      assert_not wad.file.attached?

      textures_only = WadFile.write("PWAD", [ [ "PNAMES", [ 0 ].pack("l<") ] ])
      assert_equal [ "That WAD has no maps in it." ], upload(textures_only).tap(&:validate).errors.full_messages

      hexen = WadFile.write("PWAD", [ [ "MAP01", "" ], *%w[ THINGS LINEDEFS SIDEDEFS VERTEXES SECTORS BEHAVIOR ].map { [ it, "" ] } ])
      assert_match "Hexen and UDMF", upload(hexen).tap(&:validate).errors.full_messages.first
      assert_equal 0, Wad.count
    end

    test "a WAD can be at most 16 MB, and a space's WADs 64 MB" do
      big = Struct.new(:size).new(Wad::MAX_BYTES + 1)
      assert_equal [ "That file is too big: a WAD can be at most 16 MB." ],
        Wad.from_upload(@space, big, filename: "big.wad", uploaded_by: "x").tap(&:validate).errors.full_messages

      @space.define_singleton_method(:wad_bytes) { Wad::SPACE_BYTES - 10 }
      assert_match "at most 64 MB", upload(File.binread(Wad::OFFICE)).tap(&:validate).errors.full_messages.first
    end

    test "copies of our office.wad follow the committed file (on seeding); uploads are never touched" do
      old = WadFile.parse(File.binread(Wad::OFFICE))
      old_bytes = WadFile.write(old.kind, old.lumps.map { [ it.name, it.data ] } + [ [ "OLDMARK", "" ] ])
      stale = Wad.office(@space).tap { it.read(old_bytes, filename: "office.wad") }
      stale.save!
      map = @space.maps.create!(name: "Lobby", slug: "lobby", video_mode: "explicit", map_data: { "wad_id" => stale.id, "lump" => "MAP01" })
      map.show_wad(stale, "MAP01")
      map.map_data["objects"].find { it["type"] == 30001 }["sign"] = "Kept"
      map.save!
      mine = upload(old_bytes, filename: "Office.wad").tap(&:save!)

      Wad.refresh_offices!

      assert_equal File.binread(Wad::OFFICE), stale.reload.file.download
      assert_equal old_bytes, mine.reload.file.download, "someone's upload keeps its bytes, whatever it's called"
      assert_equal "Kept", map.reload.map_data["objects"].find { it["type"] == 30001 }["sign"], "the map is re-read, keeping its settings"
      assert_no_changes(-> { stale.reload.file.blob.id }) { Wad.refresh_offices! }
    end
  end
end
