module Doom
  # A character's colours (pure): Doom draws every player with one sprite
  # and remaps its green ramp (palette 112-127) to another colour, as
  # multiplayer games do. Like Doom's own translations, it maps ramp to
  # ramp: the palette colours near the target's hue (or, for white and
  # black, light or dark greys), sorted by brightness, and each green shade
  # takes the colour at the same place in that range.
  module Translation
    GREEN = (112..127)
    HUE_RANGE = 25 # degrees either side of the target's hue

    # {green index => replacement index} for a target colour ([r, g, b]).
    def self.ramp(palette, color)
      target_hue, target_saturation, target_value = hsv(color)
      return grey_ramp(palette, target_value) if target_saturation < 0.15
      candidates = candidates(palette, target_hue, target_saturation, HUE_RANGE)
      candidates = candidates(palette, target_hue, target_saturation, HUE_RANGE * 2) if candidates.size < 4
      ramp = candidates.sort_by { palette.luma(it) }
      greens = GREEN.to_a.sort_by { palette.luma(it) }
      GREEN.to_h { |i| [ i, ramp[(greens.index(i) * (ramp.size - 1) / (greens.size - 1.0)).round] ] }
    end

    def self.candidates(palette, target_hue, target_saturation, range)
      (0...palette.colors.size).select do |i|
        hue, saturation, value = hsv(palette[i])
        saturation > 0.35 && value > 0.12 && (((hue - target_hue + 180) % 360) - 180).abs <= range
      end
    end

    # Light greys for white, dark ones for black.
    def self.grey_ramp(palette, value)
      light = value > 0.5
      ramp = (0...palette.colors.size).select do |i|
        _, saturation, v = hsv(palette[i])
        saturation < 0.12 && (light ? v > 0.3 : v.between?(0.06, 0.4))
      end.sort_by { palette.luma(it) }
      greens = GREEN.to_a.sort_by { palette.luma(it) }
      GREEN.to_h { |i| [ i, ramp[(greens.index(i) * (ramp.size - 1) / (greens.size - 1.0)).round] ] }
    end

    # [hue in degrees, saturation 0..1, value 0..1]
    def self.hsv((r, g, b))
      max, min = [ r, g, b ].max.to_f, [ r, g, b ].min.to_f
      delta = max - min
      hue = if delta.zero? then 0
      elsif max == r then 60 * (((g - b) / delta) % 6)
      elsif max == g then 60 * (((b - r) / delta) + 2)
      else 60 * (((r - g) / delta) + 4)
      end
      [ hue, max.zero? ? 0 : delta / max, max / 255 ]
    end
    private_class_method :candidates, :grey_ramp, :hsv
  end
end
