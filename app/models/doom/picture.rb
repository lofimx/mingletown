module Doom
  # Doom's picture format (pure), for sprites and wall patches: a header
  # (width, height, left and top offsets), each column's offset, then each
  # column as "posts" of opaque pixels (palette indices) with gaps between
  # them. pixels is row-major, nil where see-through.
  #
  # A post's top row is one byte, so vanilla pictures stop at 254 rows; we
  # also read the "tall patch" convention community WADs use (a post whose
  # top isn't below the last one's counts from it), but never write it.
  class Picture
    class Invalid < StandardError; end

    MAX_HEIGHT = 254
    MAX_POST = 128

    attr_reader :width, :height, :left, :top, :pixels

    def self.decode(bytes)
      bytes = bytes.b
      raise Invalid, "too short for a picture" if bytes.bytesize < 8

      width, height, left, top = bytes.unpack("S<S<s<s<")
      raise Invalid, "too short for its columns" if bytes.bytesize < 8 + (width * 4)

      pixels = Array.new(width * height)
      bytes.unpack("L<#{width}", offset: 8).each_with_index do |at, x|
        last = -1
        loop do
          raise Invalid, "a column points outside the picture" if at >= bytes.bytesize

          delta = bytes.getbyte(at)
          break if delta == 0xFF

          length = bytes.getbyte(at + 1)
          raise Invalid, "a column is cut off" if length.nil? || at + 3 + length > bytes.bytesize

          row = delta <= last ? last + delta : delta
          last = row
          length.times { |i| pixels[((row + i) * width) + x] = bytes.getbyte(at + 3 + i) if row + i < height }
          at += length + 4
        end
      end
      new(width:, height:, left:, top:, pixels:)
    end

    def initialize(width:, height:, left:, top:, pixels:)
      raise ArgumentError, "#{width}×#{height} needs #{width * height} pixels, not #{pixels.size}" unless pixels.size == width * height

      @width = width
      @height = height
      @left = left
      @top = top
      @pixels = pixels.freeze
    end

    def at(x, y) = pixels[(y * width) + x]

    def ==(other) = other.is_a?(Picture) && [ width, height, left, top, pixels ] == [ other.width, other.height, other.left, other.top, other.pixels ]

    def encode
      raise ArgumentError, "pictures we write are at most #{MAX_HEIGHT} rows tall" if height > MAX_HEIGHT

      columns = Array.new(width) { column(it) }
      header = [ width, height, left, top ].pack("S<S<s<s<")
      offset = header.bytesize + (width * 4)
      offsets = columns.map { |c| offset.tap { offset += c.bytesize } }
      header + offsets.pack("L<*") + columns.join
    end

    private

    def column(x)
      bytes = +"".b
      y = 0
      while y < height
        next y += 1 if at(x, y).nil?

        run = []
        run << at(x, y + run.size) while y + run.size < height && run.size < MAX_POST && !at(x, y + run.size).nil?
        bytes << [ y, run.size, 0, *run, 0 ].pack("C*")
        y += run.size
      end
      bytes << "\xFF".b
    end
  end
end
