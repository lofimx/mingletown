module Doom
  # Mingle Town's own Doom art, drawn in code (Raster) in the style of
  # Doom's textures: an office's walls (64×128), floors and ceilings
  # (64×64 flats) and furniture (sprites standing on the floor). Pure and
  # deterministic; OfficeWad puts it in office.wad.
  module OfficeArt
    DRYWALL = [ 178, 164, 136 ].freeze
    BLUEWALL = [ 128, 140, 152 ].freeze
    SKIRTING = [ 64, 46, 34 ].freeze
    METAL = [ 150, 152, 158 ].freeze
    DARK = [ 34, 34, 40 ].freeze
    WOOD = [ 132, 88, 50 ].freeze
    WHITE = [ 232, 232, 226 ].freeze

    WALLS = %w[ OWALL1 OWALL2 OWIND1 OWHIT1 ONOTE1 OLIFT1 OBOOK1 OKTCH1 ODOOR1 OTRAK1 OPOST1 OGLAS1 OWOOD2 OCNTR1 ].freeze
    FLATS = %w[ OCARP1 OCARP2 OCARP3 OCEIL1 OCEIL2 OLINO1 OWOOD1 OTABL1 ].freeze
    SPRITES = %w[ OSGN ODRW OCAB OCUP OSAF ODSK OCHR OPLT OCOL OCOF ].freeze

    def self.wall(name) = send(name.downcase)

    def self.flat(name) = send(name.downcase)

    # A sprite's only frame ("A0": the same from every side).
    def self.sprite(name) = send(name.downcase)

    class << self
      private

      def drywall(color, seed)
        r = Raster.new(64, 128, color, seed:)
        r.noise(7)
        r.vline(0, 0, 128, color.map { it * 0.85 }) # the seam between boards
        r.rect(0, 0, 64, 3, color.map { it * 1.08 }).hline(0, 3, 64, color.map { it * 0.8 }) # the cornice
        skirting(r)
      end

      def skirting(r)
        r.rect(0, 116, 64, 12, SKIRTING).hline(0, 116, 64, SKIRTING.map { it * 1.6 }).noise(4, 0, 116, 64, 12)
      end

      def owall1 = drywall(DRYWALL, 11)

      def owall2 = drywall(BLUEWALL, 12)

      def owind1
        r = drywall(DRYWALL, 13)
        r.rect(4, 14, 56, 86, METAL).frame(4, 14, 56, 86, METAL.map { it * 0.6 })
        r.gradient(8, 18, 48, 78, [ 96, 150, 214 ], [ 186, 212, 236 ])
        x = 8
        while x < 56 # the city across the street
          w = r.rand(5..9)
          top = r.rand(50..80)
          r.rect(x, top, [ w, 56 - x ].min, 96 - top, [ 70, 86, 116 ])
          (top + 3).step(92, 5) { |wy| (x + 1).step(x + w - 2, 3) { |wx| r[wx, wy] = [ 220, 210, 140 ] if r.rand < 0.4 } }
          x += w + 1
        end
        r.rect(31, 18, 2, 78, METAL) # the mullion
        18.step(40, 4) { |y| r.hline(8, y, 48, [ 210, 206, 196 ]).hline(8, y + 1, 48, [ 180, 176, 166 ]) } # blinds, half down
        r.hline(4, 100, 56, METAL.map { it * 1.1 })
      end

      def owhit1
        r = drywall(DRYWALL, 14)
        r.rect(4, 22, 56, 64, WHITE).frame(4, 22, 56, 64, [ 170, 172, 178 ]).noise(3, 5, 23, 54, 62)
        r.line(10, 32, 26, 32, [ 40, 60, 170 ]).line(10, 38, 22, 38, [ 40, 60, 170 ]).line(10, 44, 28, 44, [ 40, 60, 170 ])
        r.frame(34, 30, 20, 14, [ 190, 40, 40 ]).line(30, 37, 34, 37, [ 190, 40, 40 ])
        r.line(12, 56, 20, 66, DARK).line(20, 66, 30, 58, DARK).line(30, 58, 40, 70, DARK).line(40, 70, 52, 54, DARK) # a chart
        r.rect(14, 86, 36, 3, [ 160, 162, 168 ]).rect(18, 85, 6, 1, [ 40, 60, 170 ]).rect(28, 85, 6, 1, [ 190, 40, 40 ])
      end

      def onote1
        r = drywall(DRYWALL, 15)
        r.rect(4, 20, 56, 70, [ 172, 122, 72 ]).noise(14, 4, 20, 56, 70).frame(4, 20, 56, 70, WOOD.map { it * 0.7 })
        [ [ 8, 25, 18, 22, WHITE ], [ 30, 24, 24, 16, [ 236, 222, 120 ] ], [ 10, 52, 22, 30, WHITE ], [ 36, 46, 18, 20, [ 180, 220, 236 ] ],
          [ 36, 70, 18, 14, [ 236, 180, 200 ] ] ].each do |x, y, w, h, color|
          r.rect(x, y, w, h, color).shade(x + 1, y + h, w, 1, 0.6)
          (y + 4).step(y + h - 3, 3) { |ly| r.hline(x + 2, ly, w - 4 - r.rand(0..6), [ 110, 110, 118 ]) }
          r.rect(x + (w / 2), y + 1, 2, 2, [ [ 200, 30, 30 ], [ 30, 120, 200 ], [ 40, 160, 60 ] ][r.rand(0..2)])
        end
        r
      end

      def olift1
        r = Raster.new(64, 128, [ 90, 92, 98 ], seed: 16)
        r.rect(6, 20, 52, 108, [ 160, 164, 170 ])
        (20...128).each { |y| r.hline(6, y, 52, [ 160, 164, 170 ].map { it + r.rand(-10..10) }) } # brushed steel
        r.vline(31, 20, 108, DARK).vline(32, 20, 108, [ 200, 204, 210 ])
        r.rect(22, 6, 20, 10, DARK).rect(26, 8, 3, 6, [ 80, 220, 90 ]).rect(34, 8, 4, 6, [ 230, 150, 40 ]) # floor indicator
        r.rect(2, 60, 3, 10, [ 120, 120, 128 ]).rect(3, 63, 1, 2, [ 240, 200, 80 ]) # the call button
      end

      def obook1
        r = Raster.new(64, 128, WOOD.map { it * 0.6 }, seed: 17)
        r.frame(0, 0, 64, 128, WOOD.map { it * 0.8 })
        [ 4, 34, 64, 94 ].each do |shelf|
          x = 3
          while x < 60
            w = r.rand(3..6)
            h = r.rand(18..26)
            color = [ [ 140, 40, 40 ], [ 40, 70, 130 ], [ 50, 110, 60 ], [ 180, 160, 90 ], [ 110, 60, 110 ], [ 200, 190, 170 ] ][r.rand(0..5)]
            r.rect(x, shelf + 26 - h, [ w, 61 - x ].min, h, color).vline(x, shelf + 26 - h, h, color.map { it * 0.6 })
            r.hline(x + 1, shelf + 30 - h, [ w - 2, 1 ].max, [ 220, 210, 160 ]) if r.rand < 0.5
            x += w
          end
          r.rect(0, shelf + 26, 64, 4, WOOD).hline(0, shelf + 26, 64, WOOD.map { it * 1.3 })
        end
        r.noise(5)
      end

      def okitch(seed)
        r = Raster.new(64, 128, [ 150, 150, 150 ], seed:)
        0.step(127, 8) { |y| 0.step(63, 8) { |x| r.rect(x, y, 7, 7, r.rand < 0.08 ? [ 90, 150, 170 ] : [ 222, 222, 216 ].map { it - r.rand(0..8) }) } }
        skirting(r)
      end

      def oktch1 = okitch(18)

      def odoor1
        r = Raster.new(64, 128, WOOD, seed: 19)
        (0...64).each { |x| r.vline(x, 0, 128, WOOD.map { it + (Math.sin(x * 0.9) * 6) + r.rand(-6..6) }) } # grain
        r.frame(6, 50, 52, 70, WOOD.map { it * 0.75 }).frame(6, 8, 52, 36, WOOD.map { it * 0.75 })
        r.rect(14, 12, 36, 26, [ 150, 176, 190 ]).frame(14, 12, 36, 26, METAL).gradient(15, 13, 34, 24, [ 170, 196, 210 ], [ 120, 146, 160 ])
        r.rect(48, 72, 8, 3, METAL).rect(50, 70, 2, 7, METAL.map { it * 0.8 }) # the handle
        r.frame(0, 0, 64, 128, WOOD.map { it * 0.6 })
      end

      def otrak1 = Raster.new(64, 128, [ 78, 80, 86 ], seed: 20).noise(6).tap { |r| 0.step(63, 8) { r.vline(it, 0, 128, [ 58, 60, 66 ]) } }

      def opost1
        r = drywall(BLUEWALL, 21)
        r.rect(10, 20, 44, 60, DARK).gradient(12, 22, 40, 40, [ 230, 150, 90 ], [ 250, 210, 140 ]) # sunset
        r.ellipse(32, 50, 7, 7, [ 255, 236, 170 ])
        (12..51).each { |x| top = 50 - (12 - ((x - 31).abs / 2.0)).abs.clamp(0, 12); r.vline(x, top.round, 62 - top.round, [ 60, 60, 90 ]) } # mountains
        r.rect(12, 62, 40, 16, DARK).rect(18, 67, 28, 3, WHITE).rect(22, 72, 20, 2, [ 170, 170, 170 ]) # its slogan
      end

      def oglas1
        r = Raster.new(64, 128, [ 186, 206, 212 ], seed: 22).noise(3)
        r.rect(0, 0, 64, 6, METAL).rect(0, 122, 64, 6, METAL).rect(0, 0, 3, 128, METAL).rect(61, 0, 3, 128, METAL)
        r.rect(3, 54, 58, 18, [ 222, 232, 234 ]).noise(4, 3, 54, 58, 18) # the frosted band
        r.line(10, 14, 22, 2, [ 230, 240, 244 ]).line(14, 20, 30, 4, [ 230, 240, 244 ]) # reflections
      end

      def owood2
        r = Raster.new(64, 128, WOOD.map { it * 0.85 }, seed: 23)
        (0...128).each { |y| r.hline(0, y, 64, WOOD.map { it * 0.85 + (Math.sin(y * 0.7) * 5) + r.rand(-5..5) }) }
        r.hline(0, 0, 64, WOOD.map { it * 1.2 })
      end

      def ocntr1
        r = Raster.new(64, 128, [ 196, 186, 168 ], seed: 24).noise(4)
        r.rect(0, 0, 64, 6, [ 120, 80, 48 ]).hline(0, 6, 64, [ 90, 60, 36 ])
        0.step(63, 32) { r.vline(it, 6, 122, [ 160, 150, 134 ]) }
        skirting(r)
      end

      def carpet(color, seed)
        r = Raster.new(64, 64, color, seed:).noise(16)
        r.hline(0, 0, 64, color.map { it * 0.8 }).vline(0, 0, 64, color.map { it * 0.8 })
        r.hline(0, 32, 64, color.map { it * 0.88 }).vline(32, 0, 64, color.map { it * 0.88 })
      end

      def ocarp1 = carpet([ 78, 90, 112 ], 31)

      def ocarp2 = carpet([ 112, 44, 50 ], 32)

      def ocarp3 = carpet([ 72, 96, 82 ], 33)

      def ceiling(seed)
        r = Raster.new(64, 64, [ 204, 202, 196 ], seed:)
        r.noise(4)
        [ 0, 32 ].each { r.hline(0, it, 64, [ 150, 150, 152 ]).vline(it, 0, 64, [ 150, 150, 152 ]) }
        64.times { r[r.rand(0..63), r.rand(0..63)] = [ 176, 174, 168 ] } # perforations
        r
      end

      def oceil1 = ceiling(34)

      def oceil2
        r = ceiling(35)
        r.rect(4, 4, 56, 56, [ 250, 250, 240 ]).frame(4, 4, 56, 56, METAL)
        8.step(56, 6) { r.hline(5, it, 54, [ 222, 222, 214 ]) } # louvres
        r
      end

      def olino1
        r = Raster.new(64, 64, nil, seed: 36)
        8.times { |y| 8.times { |x| r.rect(x * 8, y * 8, 8, 8, (x + y).even? ? [ 214, 206, 184 ] : [ 120, 120, 128 ]) } }
        r.noise(5)
      end

      def owood1
        r = Raster.new(64, 64, nil, seed: 37)
        8.times do |row|
          offset = r.rand(0..63)
          color = WOOD.map { it + r.rand(-14..14) }
          r.rect(0, row * 8, 64, 8, color).hline(0, row * 8, 64, color.map { it * 0.7 })
          r.vline(offset, row * 8, 8, color.map { it * 0.6 })
        end
        r.noise(6)
      end

      def otabl1 = Raster.new(64, 64, [ 96, 62, 34 ], seed: 38).noise(6).tap { |r| 0.step(63, 4) { r.hline(0, it, 64, [ 104, 68, 38 ]) } }

      # Sprites: see-through backgrounds, drawn standing on their bottom row.

      def osgn
        r = Raster.new(34, 60, nil, seed: 41)
        r.rect(16, 30, 3, 28, METAL.map { it * 0.7 }).rect(8, 57, 18, 3, DARK)
        r.rect(1, 2, 32, 30, [ 172, 122, 72 ]).noise(12, 1, 2, 32, 30).frame(1, 2, 32, 30, WOOD.map { it * 0.7 })
        r.rect(4, 6, 12, 14, WHITE).rect(18, 8, 12, 10, [ 236, 222, 120 ]).rect(8, 22, 18, 7, [ 180, 220, 236 ])
        [ 9, 12, 15 ].each { r.hline(6, it, 8, [ 110, 110, 118 ]) }
        r
      end

      def drawers(r, x, y, w, h, count, color)
        r.rect(x, y, w, h, color).frame(x, y, w, h, color.map { it * 0.6 })
        count.times do |i|
          top = y + 2 + (i * (h - 4) / count)
          r.frame(x + 2, top, w - 4, ((h - 4) / count) - 1, color.map { it * 0.75 })
          r.rect(x + (w / 2) - 3, top + 3, 6, 2, METAL.map { it * 1.2 })
        end
        r
      end

      def odrw = drawers(Raster.new(28, 34, nil, seed: 42), 0, 0, 28, 34, 3, [ 120, 124, 132 ]).noise(4)

      def ocab = drawers(Raster.new(30, 56, nil, seed: 43), 0, 0, 30, 56, 4, [ 196, 186, 160 ]).noise(4)

      def ocup
        r = Raster.new(48, 74, nil, seed: 44)
        r.rect(0, 0, 48, 74, [ 140, 144, 150 ]).frame(0, 0, 48, 74, DARK).vline(23, 2, 70, DARK).vline(24, 2, 70, [ 180, 184, 190 ])
        r.rect(19, 34, 2, 8, METAL.map { it * 1.2 }).rect(27, 34, 2, 8, METAL.map { it * 1.2 }).noise(4)
      end

      def osaf
        r = Raster.new(36, 40, nil, seed: 45)
        r.rect(0, 0, 36, 40, [ 62, 78, 70 ]).frame(0, 0, 36, 40, DARK).frame(3, 3, 30, 34, [ 40, 52, 46 ])
        r.ellipse(18, 18, 7, 7, METAL).ellipse(18, 18, 3, 3, DARK).rect(26, 26, 5, 2, METAL).noise(4)
      end

      def odsk
        r = Raster.new(62, 48, nil, seed: 46)
        r.rect(16, 2, 30, 22, DARK).rect(18, 4, 26, 18, [ 40, 90, 170 ]).gradient(19, 5, 24, 16, [ 90, 150, 220 ], [ 40, 80, 160 ]) # the monitor
        r.rect(28, 24, 6, 4, DARK).rect(22, 27, 18, 2, DARK)
        r.rect(0, 29, 62, 5, [ 150, 108, 66 ]).hline(0, 29, 62, [ 186, 140, 90 ]).hline(0, 33, 62, [ 100, 70, 40 ]) # the top
        r.rect(14, 28, 22, 1, [ 60, 60, 64 ]) # the keyboard
        r.rect(2, 34, 4, 14, DARK).rect(56, 34, 4, 14, DARK)
        drawers(r, 40, 34, 14, 14, 2, [ 120, 124, 132 ])
      end

      def ochr
        r = Raster.new(30, 42, nil, seed: 47)
        r.rect(6, 0, 18, 20, [ 40, 40, 46 ]).frame(6, 0, 18, 20, [ 20, 20, 24 ]) # the back
        r.rect(4, 20, 22, 6, [ 48, 48, 54 ]).rect(14, 26, 3, 10, METAL.map { it * 0.6 })
        r.line(15, 36, 2, 40, DARK).line(15, 36, 28, 40, DARK).line(15, 36, 15, 41, DARK) # the star base
      end

      def oplt
        r = Raster.new(32, 58, nil, seed: 48)
        r.rect(8, 40, 16, 18, [ 170, 90, 54 ]).hline(6, 40, 20, [ 190, 106, 64 ]).noise(5, 8, 40, 16, 18)
        14.times do
          cx = 16 + r.rand(-10..10)
          cy = r.rand(4..36)
          r.ellipse(cx, cy, r.rand(3..5), r.rand(6..9), [ 50 + r.rand(0..30), 120 + r.rand(0..50), 50 + r.rand(0..20) ])
        end
        r.vline(16, 20, 20, [ 70, 90, 40 ])
      end

      def ocol
        r = Raster.new(22, 58, nil, seed: 49)
        r.ellipse(11, 9, 8, 9, [ 120, 180, 230 ]).ellipse(9, 7, 2, 4, [ 190, 225, 245 ]) # the bottle
        r.rect(3, 18, 16, 40, [ 226, 226, 220 ]).frame(3, 18, 16, 40, [ 170, 170, 166 ])
        r.rect(6, 26, 4, 3, [ 60, 110, 200 ]).rect(12, 26, 4, 3, [ 200, 50, 50 ]).rect(6, 30, 10, 2, DARK)
      end

      def ocof
        r = Raster.new(28, 36, nil, seed: 50)
        r.rect(2, 0, 24, 36, [ 44, 44, 50 ]).frame(2, 0, 24, 36, [ 24, 24, 28 ]).rect(5, 3, 18, 6, METAL)
        r.rect(19, 10, 3, 3, [ 220, 40, 40 ]).rect(8, 14, 12, 12, [ 24, 24, 28 ]).rect(11, 20, 6, 6, WHITE) # the cup
        r.rect(2, 30, 24, 6, METAL.map { it * 0.8 })
      end
    end
  end
end
