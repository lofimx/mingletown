module Doom
  # A WAD file's lumps (pure): the header ("IWAD" or "PWAD", the lump count
  # and where the directory is), then the directory's 16-byte entries
  # (offset, size, an 8-character name). Lumps are binary strings. Also
  # writes WADs, for the scripts that build Mingle Town's own.
  class WadFile
    class Invalid < StandardError; end

    Lump = Data.define(:name, :data)

    KINDS = %w[ IWAD PWAD ].freeze
    # The lumps that may follow a map's marker, in any order (vanilla, Hexen and UDMF).
    MAP_LUMP_NAMES = %w[ THINGS LINEDEFS SIDEDEFS VERTEXES SEGS SSECTORS NODES SECTORS REJECT BLOCKMAP BEHAVIOR SCRIPTS
                         TEXTMAP ZNODES DIALOGUE ENDMAP ].freeze
    REQUIRED = %w[ THINGS LINEDEFS SIDEDEFS VERTEXES SECTORS ].freeze

    attr_reader :kind, :lumps

    def self.parse(bytes)
      bytes = bytes.b
      raise Invalid, "This isn't a WAD file (it should start with IWAD or PWAD)." unless bytes.bytesize >= 12 && KINDS.include?(bytes.byteslice(0, 4))

      count, offset = bytes.byteslice(4, 8).unpack("l<l<")
      raise Invalid, "This WAD's directory is missing or cut off." if count.negative? || offset.negative? || offset + (count * 16) > bytes.bytesize

      lumps = Array.new(count) do |i|
        position, size, name = bytes.byteslice(offset + (i * 16), 16).unpack("l<l<Z8")
        if position.negative? || size.negative? || position + size > bytes.bytesize
          raise Invalid, "This WAD's lump #{name.inspect} runs past the end of the file."
        end

        Lump.new(name: name.upcase, data: bytes.byteslice(position, size))
      end
      new(bytes.byteslice(0, 4), lumps)
    end

    # The bytes of a WAD of +kind+ holding +lumps+ ([name, data] pairs).
    def self.write(kind, lumps)
      body = +"".b
      directory = +"".b
      lumps.each do |name, data|
        data = data.to_s.b
        directory << [ 12 + body.bytesize, data.bytesize, name.to_s.upcase ].pack("l<l<a8")
        body << data
      end
      [ kind, lumps.size, 12 + body.bytesize ].pack("a4l<l<") + body + directory
    end

    def initialize(kind, lumps)
      @kind = kind
      @lumps = lumps.freeze
    end

    # The data of the last lump named +name+, or nil.
    def lump(name) = lumps.reverse_each.find { it.name == name }&.data

    # The names of the maps in this WAD: markers followed by map lumps.
    def maps = map_ranges.keys

    # A map's lumps ({name => data}), or nil.
    def map_lumps(name)
      range = map_ranges[name] or return nil
      lumps[range].to_h { [ it.name, it.data ] }
    end

    # "Doom" (vanilla), "Hexen" or "UDMF".
    def format(name)
      lumps = map_lumps(name) || {}
      if lumps.key?("TEXTMAP") then "UDMF"
      elsif lumps.key?("BEHAVIOR") then "Hexen"
      else "Doom"
      end
    end

    private

    # {marker name => index range of its lumps}
    def map_ranges
      @map_ranges ||= lumps.each_index.each_with_object({}) do |i, maps|
        next if MAP_LUMP_NAMES.include?(lumps[i].name)

        last = i
        last += 1 while last + 1 < lumps.size && MAP_LUMP_NAMES.include?(lumps[last + 1].name)
        names = lumps[(i + 1)..last].map(&:name)
        maps[lumps[i].name] = (i + 1)..last if (REQUIRED - names).empty? || names.first == "TEXTMAP"
      end
    end
  end
end
