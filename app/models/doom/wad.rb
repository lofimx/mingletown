module Doom
  # A WAD file in a space, uploaded by a moderator (or office.wad, for the
  # town and new spaces). The file is kept with Active Storage; the record
  # keeps what's in it: its kind (IWAD or PWAD) and its maps ({lump,
  # format}). Maps in Doom's own format can be walked in; Hexen and UDMF
  # maps are listed but can't be used yet.
  class Wad < ApplicationRecord
    MAX_BYTES = 16.megabytes
    SPACE_BYTES = 64.megabytes
    OFFICE = Rails.root.join("public/doom/assets/office.wad")

    belongs_to :space
    has_one_attached :file

    validates :name, presence: true, length: { maximum: 80 }
    validates :kind, inclusion: { in: %w[ IWAD PWAD ] }, if: -> { problems.empty? }
    validates :uploaded_by, presence: true
    validate { problems.each { errors.add(:base, it) } }

    # What's wrong with the file, found while reading it (kept across validations).
    def problems = @problems ||= []

    # A new WAD from an upload (+io+ responds to read and size), checked;
    # unsaved, with errors, if it isn't a WAD with a map we can use or there
    # isn't room for it.
    def self.from_upload(space, io, filename:, uploaded_by:)
      wad = space.wads.new(name: File.basename(filename.to_s, ".*").first(80).presence || "WAD", uploaded_by:)
      return wad.tap { it.problems << "That file is too big: a WAD can be at most #{MAX_BYTES / 1.megabyte} MB." } if io.size > MAX_BYTES
      if space.wad_bytes + io.size > SPACE_BYTES
        return wad.tap { it.problems << "#{space.name}'s WADs can take up at most #{SPACE_BYTES / 1.megabyte} MB. Delete one to make room." }
      end

      wad.read(io.read, filename:)
    end

    # office.wad, as a new space's (or the town's) WAD.
    # Copies of our office.wad are marked as uploaded by Mingle Town (no name
    # can have a space in it, so no person's upload is ever mistaken for one).
    OFFICE_UPLOADER = "Mingle Town".freeze

    def self.office(space) = space.wads.new(name: "Office", uploaded_by: OFFICE_UPLOADER).read(File.binread(OFFICE), filename: "office.wad")

    # Brings every space's copy of office.wad up to date with the committed
    # file (bin/rails doom:build), re-reading the maps that use it and keeping
    # their settings. Seeding runs it on every deploy; unchanged copies are skipped.
    def self.refresh_offices!
      bytes = File.binread(OFFICE)
      checksum = OpenSSL::Digest::MD5.base64digest(bytes)
      where(uploaded_by: OFFICE_UPLOADER).includes(file_attachment: :blob).find_each do |wad|
        next if wad.file.blob&.checksum == checksum

        transaction do
          wad.read(bytes, filename: "office.wad").save!
          wad.space.maps.select { it.map_data["wad_id"] == wad.id }.each do |map|
            map.show_wad(wad, map.map_data["lump"])
            map.save!
          end
        end
      end
    end

    # Fills in kind and maps from the file's bytes, and attaches it (saved with the record).
    def read(bytes, filename:)
      parsed = @parsed = WadFile.parse(bytes)
      self.kind = parsed.kind
      self.maps = parsed.maps.map { { "lump" => it, "format" => parsed.format(it) } }
      if playable_maps.empty?
        problems << (maps.empty? ? "That WAD has no maps in it." : "That WAD has no maps in Doom's own format (Hexen and UDMF maps can't be used yet).")
      else
        file.attach(io: StringIO.new(bytes), filename: File.basename(filename.to_s), content_type: "application/octet-stream", identify: false)
      end
      self
    rescue WadFile::Invalid => e
      problems << e.message
      self
    end

    # The lumps of the maps we can walk in.
    def playable_maps = maps.select { it["format"] == "Doom" }.map { it["lump"] }

    # A map's Level, from the file just read, or else the stored file.
    def level(lump) = Level.parse(parsed.map_lumps(lump))

    def reload(...)
      @parsed = nil
      super
    end

    private def parsed = @parsed ||= WadFile.parse(file.download)

    def byte_size = file.attached? ? file.blob.byte_size : 0
  end
end
