module Doom
  # A small RGB canvas for drawing Mingle Town's own Doom art in code (pure,
  # deterministic: noise comes from a seeded Random). Pixels are [r, g, b]
  # floats, or nil where see-through (sprites). #indices quantises it to a
  # Doom palette with a light ordered dither, which gives the grain of
  # Doom's hand-drawn textures.
  class Raster
    BAYER = [ [ 0, 8, 2, 10 ], [ 12, 4, 14, 6 ], [ 3, 11, 1, 9 ], [ 15, 7, 13, 5 ] ].freeze

    attr_reader :width, :height

    def initialize(width, height, color = nil, seed: 1)
      @width = width
      @height = height
      @pixels = Array.new(width * height) { color&.dup }
      @random = Random.new(seed)
    end

    def [](x, y) = (@pixels[(y * width) + x] if x.between?(0, width - 1) && y.between?(0, height - 1))

    def []=(x, y, color)
      @pixels[(y * width) + x] = color&.map(&:to_f) if x.between?(0, width - 1) && y.between?(0, height - 1)
    end

    def rand(range = nil) = range ? @random.rand(range) : @random.rand

    # A filled rectangle (x, y, w, h).
    def rect(x, y, w, h, color)
      (y...(y + h)).each { |py| (x...(x + w)).each { |px| self[px, py] = color } }
      self
    end

    # A one-pixel outline.
    def frame(x, y, w, h, color)
      rect(x, y, w, 1, color).rect(x, y + h - 1, w, 1, color).rect(x, y, 1, h, color).rect(x + w - 1, y, 1, h, color)
    end

    def hline(x, y, w, color) = rect(x, y, w, 1, color)

    def vline(x, y, h, color) = rect(x, y, 1, h, color)

    def line(x0, y0, x1, y1, color)
      steps = [ (x1 - x0).abs, (y1 - y0).abs, 1 ].max
      (0..steps).each { |i| self[(x0 + ((x1 - x0) * i / steps.to_f)).round, (y0 + ((y1 - y0) * i / steps.to_f)).round] = color }
      self
    end

    def ellipse(cx, cy, rx, ry, color)
      ((cy - ry).floor..(cy + ry).ceil).each do |y|
        ((cx - rx).floor..(cx + rx).ceil).each do |x|
          self[x, y] = color if (((x - cx) / rx.to_f)**2) + (((y - cy) / ry.to_f)**2) <= 1
        end
      end
      self
    end

    # Top-to-bottom blend from +top+ to +bottom+ over the rectangle.
    def gradient(x, y, w, h, top, bottom)
      h.times { |i| hline(x, y + i, w, mix(top, bottom, h == 1 ? 0 : i / (h - 1.0))) }
      self
    end

    # Brightens or darkens every painted pixel in the rectangle by up to ±amount.
    def noise(amount, x = 0, y = 0, w = width, h = height)
      (y...(y + h)).each do |py|
        (x...(x + w)).each do |px|
          c = self[px, py] or next
          d = (rand * 2 - 1) * amount
          self[px, py] = c.map { it + d }
        end
      end
      self
    end

    # Multiplies the rectangle's colours (shade below 1 darkens).
    def shade(x, y, w, h, factor)
      (y...(y + h)).each { |py| (x...(x + w)).each { |px| (c = self[px, py]) && (self[px, py] = c.map { it * factor }) } }
      self
    end

    # Copies another raster onto this one at (x, y), skipping its see-through pixels.
    def paste(other, x, y)
      other.height.times { |py| other.width.times { |px| (c = other[px, py]) && (self[x + px, y + py] = c) } }
      self
    end

    # Palette indices (nil stays nil), dithered.
    def indices(palette)
      Array.new(width * height) do |i|
        c = @pixels[i] or next nil
        d = (BAYER[(i / width) % 4][(i % width) % 4] / 16.0 - 0.5) * 10
        palette.nearest(*c.map { (it + d).clamp(0, 255) })
      end
    end

    def mix(a, b, t) = a.zip(b).map { |p, q| p + ((q - p) * t) }
  end
end
