# A picture from the drawing board: checks that it's a whole PNG of a size
# the board makes, and keeps only the chunks that draw it (no text, no
# metadata, nothing after its end). Pure.
module Pali::Drawing::Png
  SIGNATURE = "\x89PNG\r\n\x1A\n".b.freeze
  MAX_BYTES = 600.kilobytes
  MAX_SIDE = 1024
  KEPT = %w[ IHDR PLTE tRNS IDAT IEND ].freeze

  module_function

  # The clean picture, or nil.
  def clean(bytes)
    bytes = bytes.to_s.b
    return if bytes.bytesize > MAX_BYTES || !bytes.start_with?(SIGNATURE)

    chunks = chunks(bytes) or return
    return unless chunks.first.first == "IHDR" && chunks.last.first == "IEND" && chunks.any? { it.first == "IDAT" } && size?(chunks.first.last)

    SIGNATURE + chunks.select { KEPT.include?(it.first) }.map { |type, data| [ data.bytesize ].pack("N") + type + data + [ Zlib.crc32(type + data) ].pack("N") }.join.b
  end

  # Up to and with IEND, or nil if it's cut short or damaged.
  def chunks(bytes)
    at, found = SIGNATURE.bytesize, []
    while at + 12 <= bytes.bytesize
      length, type = bytes.byteslice(at, 8).unpack("Na4")
      data = bytes.byteslice(at + 8, length)
      return unless data&.bytesize == length && bytes.byteslice(at + 8 + length, 4)&.unpack1("N") == Zlib.crc32(type + data)

      found << [ type, data ]
      return found if type == "IEND"

      at += 12 + length
    end
    nil
  end

  def size?(header) = header.unpack("NN").all? { it.between?(1, MAX_SIDE) }
end
