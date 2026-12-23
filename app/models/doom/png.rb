require "zlib"

module Doom
  # A minimal PNG writer (pure): 8-bit RGBA, no filtering. For the
  # character picker's previews, made by script/doom/import_freedoom.rb.
  module Png
    def self.encode(width, height, rgba)
      raise ArgumentError, "#{width}×#{height} needs #{width * height * 4} bytes" unless rgba.bytesize == width * height * 4

      rows = Array.new(height) { |y| "\x00".b + rgba.byteslice(y * width * 4, width * 4) }.join
      "\x89PNG\r\n\x1A\n".b + chunk("IHDR", [ width, height, 8, 6, 0, 0, 0 ].pack("NNCCCCC")) +
        chunk("IDAT", Zlib::Deflate.deflate(rows, Zlib::BEST_COMPRESSION)) + chunk("IEND", "")
    end

    def self.chunk(type, data)
      [ data.bytesize ].pack("N") + type.b + data.b + [ Zlib.crc32(type + data) ].pack("N")
    end
    private_class_method :chunk
  end
end
