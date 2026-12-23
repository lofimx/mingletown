module Doom
  # A Doom palette (PLAYPAL's first 256 colours; pure): colours by index,
  # and the nearest index to a colour (weighted for how eyes see), cached.
  class Palette
    attr_reader :colors

    def self.from_playpal(bytes) = new(bytes.b.byteslice(0, 768).unpack("C*").each_slice(3).to_a)

    def initialize(colors)
      @colors = colors.freeze
      @nearest = {}
    end

    def [](index) = colors[index]

    def nearest(r, g, b, among: nil)
      key = [ r.round.clamp(0, 255), g.round.clamp(0, 255), b.round.clamp(0, 255), among ]
      @nearest[key] ||= (among || (0...colors.size)).min_by do |i|
        cr, cg, cb = colors[i]
        mean = (cr + key[0]) / 2.0
        ((2 + (mean / 256)) * ((cr - key[0])**2)) + (4 * ((cg - key[1])**2)) + ((2 + ((255 - mean) / 256)) * ((cb - key[2])**2))
      end
    end

    # Brightness, 0..255.
    def luma(index)
      r, g, b = colors[index]
      (0.299 * r) + (0.587 * g) + (0.114 * b)
    end
  end
end
