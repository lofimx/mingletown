module Pali
  module SeedMap
    # Insomnia's Gallia, the dream realm (plans/2026-12-25-insomnia-gallia.md),
    # reached by falling asleep:
    #   - Lapin-Perdu: the park where you wake (lapin-perdu), and the square
    #     (lapin-perdu-place), each closed by a gate until you've been kind;
    #   - the road of dreams (route), Toulapin to its south, the forest of
    #     Brocélidort (foret) to its north;
    #   - the crossroads of the four winds (quatre-vents), Oreillac-la-Licorne
    #     (oreillac) and Chanterelle-sous-Bois (chanterelle). The road on, to
    #     Capharnaüm, is closed for now by a boulder that won't wake up.
    # The main road is always safe; monsters keep to the forest's corners.
    module Gallia
      EAST, WEST, NORTH, SOUTH = [ 23, 9 ], [ 0, 9 ], [ 12, 0 ], [ 12, 17 ]
      CHANTERELLE_BED = [ 14, 14 ].freeze # by the inn; its twin is in Champignelles (France)

      MAPS = {
        "lapin-perdu" => { name: "Lapin-Perdu, the park", video_mode: "explicit", capacity: nil },
        "lapin-perdu-place" => { name: "Lapin-Perdu, the square", video_mode: "explicit", capacity: nil },
        "route" => { name: "The road of dreams", video_mode: "explicit", capacity: nil },
        "toulapin" => { name: "Toulapin", video_mode: "explicit", capacity: nil },
        "foret" => { name: "The forest of Brocélidort", video_mode: "explicit", capacity: nil },
        "quatre-vents" => { name: "The four winds", video_mode: "explicit", capacity: nil },
        "oreillac" => { name: "Oreillac-la-Licorne", video_mode: "explicit", capacity: nil },
        "chanterelle" => { name: "Chanterelle-sous-Bois", video_mode: "explicit", capacity: nil }
      }.freeze

      SIGNS = {
        "welcome" => "Welcome to Insomnia, a land of dreams! Everyone here speaks French, and nobody minds mistakes. Say « Bonjour ! » to start. " \
                     "To wake up, lie down in a bed.",
        "fountain" => "Place de la Carotte. The fountain works. The clock doesn't, and nobody is late.",
        "road" => "North: the forest. South: Toulapin. East: the four winds. West: Lapin-Perdu.",
        "toulapin" => "Toulapin. All bunnies, all day.",
        "forest" => "The forest of Brocélidort. The path is safe. Off the path, some of the locals are grumpy: bring a stick, or a magic word. " \
                    "If you run out of hearts, you wake up in the last village.",
        "winds" => "The four winds. North: Oreillac-la-Licorne. South: Chanterelle-sous-Bois. West: the road of dreams. " \
                   "East: Capharnaüm (closed: the boulder is asleep, and nobody dares).",
        "oreillac" => "Oreillac-la-Licorne. Please don't touch the horns.",
        "chanterelle" => "Chanterelle-sous-Bois. Party tonight! Party every night!"
      }.freeze

      NPCS = {
        "lapin-perdu" => [ [ "ga_pompon", 8, 7, 0 ], [ "ga_biscotte", 10, 7, 0 ], [ "ga_noisette", 18, 2, 3 ] ],
        "lapin-perdu-place" => [ [ "ga_mirabelle", 17, 12, 0 ], [ "ga_levain", 7, 7, 0 ], [ "ga_tomme", 17, 7, 0 ], [ "ga_eglantine", 6, 13, 1 ] ],
        "route" => [ [ "ga_braisillon", 7, 7, 0 ] ],
        "toulapin" => [ [ "ga_vanille", 9, 6, 0 ], [ "ga_grognon", 17, 11, 3 ], [ "ga_turbo", 7, 12, 1 ] ],
        "foret" => [ [ "ga_fournaise", 19, 2, 0 ] ],
        "quatre-vents" => [ [ "ga_zephyr", 8, 6, 0 ] ],
        "oreillac" => [ [ "ga_galopin", 6, 9, 0 ], [ "ga_aurore", 12, 7, 0 ] ],
        "chanterelle" => [ [ "ga_girolle", 10, 8, 0 ], [ "ga_cep", 13, 7, 0 ] ]
      }.freeze

      LEGEND = { "T" => "dream-tree", "N" => "night-tree", "f" => "giant-flower", "m" => "toadstools", "L" => "lantern-mushroom",
                 "~" => "stream", "c" => "carrot-patch", "l" => "lanterns", "t" => "party-table", "C" => "carrot-tower" }.freeze

      ART = {
        "lapin-perdu" => <<~ART,
          TTTTTTTTTTTTTTTTTTTTTTTT
          T.............f.......TT
          T...f.........f.......TT
          T.............f.f..f..TT
          T..T..............T...TT
          T.....................TT
          T.....................TT
          T............m........TT
          T.....................TT
          T.......................
          T.....................TT
          T..f..................TT
          T..........T..........TT
          T.................f...TT
          T......f..............TT
          T..............T......TT
          T..T..................TT
          TTTTTTTTTTTTTTTTTTTTTTTT
        ART
        "lapin-perdu-place" => <<~ART,
          TTTTTTTTTTTTTTTTTTTTTTTT
          T......................T
          T......................T
          T......................T
          T.....................fT
          T...........f..........T
          T......................T
          T.....................fT
          T......................T
          ........................
          T......................T
          Tf.....................T
          T......................T
          T......................T
          T.......f..............T
          T.............f......f.T
          T......................T
          TTTTTTTTTTTTTTTTTTTTTTTT
        ART
        "route" => <<~ART,
          TTTTNTTTNNTN.NNTNTTTNTTT
          T...f.............T....T
          T......T.......f.......T
          T.................f....T
          T..T......f............T
          T.............T........T
          T.....................fT
          T...m..............m...T
          T......................T
          ........................
          T......................T
          T....T........f........T
          T..................T...T
          T.......f..............T
          T..f...........T.......T
          T........T...........f.T
          T....f............f....T
          TTTTTTTTTTTT.TTTTTTTTTTT
        ART
        "toulapin" => <<~ART,
          TTTTTTTTTTTT.TTTTTTTTTTT
          T...C..............C...T
          T......................T
          T..................f...T
          T......................T
          T.C....................T
          T...................C..T
          T......................T
          T......................T
          T....f.................T
          T......................T
          T......................T
          T.................cc...T
          Tf................cc...T
          T..........C......cc...T
          T..C..................fT
          T......f.......f.......T
          TTTTTTTTTTTTTTTTTTTTTTTT
        ART
        "foret" => <<~ART,
          NNNNNNNNNNNNNNNNNNNNNNNN
          N.....L.......N......L.N
          N..N..........N........N
          N.............N........N
          N........L....N........N
          ~~~~.~~~~~~~~~NNNN.NNNNN
          N.............N........N
          N..L.....N......L......N
          N.....................NN
          ...................N...N
          N...N.....N............N
          N..........L......L....N
          N...................NNNN
          N.......N..............N
          N..L................N..N
          N.........N....N....NNNN
          N....N........L........N
          NNNNNNNNNNNN.NNNNNNNNNNN
        ART
        "quatre-vents" => <<~ART,
          TTTTTTTTTTTT.TTTTTTTTTTT
          T...f..............f...T
          T......................T
          T....................T.T
          T..T...................T
          T..............f.......T
          T......................T
          T.....................fT
          T......................T
          ........................
          T......................T
          T...f...............m..T
          T......................T
          T.........T............T
          T..............f.......T
          Tf.................T...T
          T......m...............T
          TTTTTTTTTTTT.TTTTTTTTTTT
        ART
        "oreillac" => <<~ART,
          TTTTTTTTTTTTTTTTTTTTTTTT
          T...f..............f...T
          T..T................T..T
          T......................T
          T.....f...........f....T
          T......................T
          T......................T
          T......................T
          T.....................fT
          T......................T
          T......................T
          Tf.....................T
          T......................T
          T........f....f........T
          T......................T
          T........f....f........T
          T......................T
          TTTTTTTTTTTT.TTTTTTTTTTT
        ART
        "chanterelle" => <<~ART
          NNNNNNNNNNNN.NNNNNNNNNNN
          NL....................LN
          N.........m............N
          N.....................mN
          N......................N
          N......................N
          N........l....l........N
          N......................N
          N......t.......t.......N
          N.......................
          N......................N
          N........l....l........N
          N.....................LN
          N.......L..............N
          N......................N
          N......................N
          N..m......m.........m..N
          NNNNNNNNNNNNNNNNNNNNNNNN
        ART
      }.transform_values { it.lines(chomp: true).freeze }.freeze

      module_function

      def lapin_perdu
        b = meadow("lapin-perdu") { |x, z| z == 9 && x > 3 }
        (1..16).each { |z| b.object(z == 9 ? "flower-arch" : "pickets", 21, z, rot: 1) }
        b.object("bed-dream", 3, 8)
        b.sign(5, 8, SIGNS["welcome"])
        way(b, EAST, "lapin-perdu-place", "Lapin-Perdu, the square", WEST, needs: %w[ cle-barriere ])
        finish(b, "lapin-perdu", "Lapin-Perdu", spawn: [ 3, 9 ], refuge: true)
      end

      def lapin_perdu_place
        b = meadow("lapin-perdu-place") { |x, z| z == 9 || x.between?(8, 14) && z.between?(7, 11) || x == 11 && z.between?(4, 15) }
        b.big("fountain", 11, 9, 3, 3)
        b.big("burrow-bakery", 5, 4, 3, 2)
        b.big("cheese-house", 17, 4, 3, 2)
        [ 11, 18 ].each { |x| b.big("burrow", x, x == 11 ? 2 : 15, 3, 2) }
        b.object("picnic-blanket", 16, 13)
        b.object("menthe", 3, 15, "item" => "menthe")
        b.object("bed-dream", 21, 14)
        b.object("animals/lapereau", 13, 12, rot: 3)
        b.sign(9, 7, SIGNS["fountain"])
        way(b, WEST, "lapin-perdu", "Lapin-Perdu, the park", EAST, by: 3) # inside the park's gate
        way(b, EAST, "route", "The road of dreams", WEST, needs: %w[ panier ])
        finish(b, "lapin-perdu-place", "Lapin-Perdu", spawn: [ 9, 12 ], refuge: true)
      end

      def route
        b = meadow("route") { |x, z| z == 9 || x == 12 }
        b.big("rainbow", 18, 5, 3, 1)
        b.object("baton", 15, 12, "item" => "baton")
        b.sign(13, 8, SIGNS["road"])
        way(b, WEST, "lapin-perdu-place", "Lapin-Perdu", EAST)
        way(b, NORTH, "foret", "The forest of Brocélidort", SOUTH)
        way(b, SOUTH, "toulapin", "Toulapin", NORTH)
        way(b, EAST, "quatre-vents", "The four winds", WEST)
        finish(b, "route", "La route des Songes", spawn: [ 2, 9 ])
      end

      def toulapin
        b = meadow("toulapin") { |x, z| x == 12 && z < 13 || z == 8 && x.between?(5, 19) }
        b.big("burrow", 5, 14, 3, 2)
        b.big("burrow", 15, 3, 3, 2)
        b.object("ice-cream-cart", 8, 5)
        b.object("bed-dream", 20, 9)
        [ [ 14, 9, 0 ], [ 16, 6, 3 ], [ 10, 11, 1 ] ].each { |x, z, rot| b.object("animals/lapereau", x, z, rot:) }
        b.sign(13, 2, SIGNS["toulapin"])
        way(b, NORTH, "route", "The road of dreams", SOUTH)
        finish(b, "toulapin", "Toulapin", spawn: [ 12, 3 ], refuge: true)
      end

      def foret
        b = Builder.new
        b.fill { |x, z| x == 12 && z >= 9 || z == 9 && x <= 12 ? "ground/dream-path" : "ground/moss" }
        b.ground("ground/ice", 4, 5) # under the ford, once it's frozen
        b.art(ART["foret"], LEGEND)
        b.object("ford", 4, 5, "spell" => "glace")
        b.object("shadow", 18, 5, "spell" => "lumiere")
        b.object("brambles", 20, 13, "spell" => "feu")
        b.object("tambour", 10, 2, "item" => "tambour")
        b.object("carotte", 22, 13, "item" => "carotte")
        { "gelee" => [ 17, 14 ], "gobelin" => [ 4, 13 ], "zombie" => [ 18, 8 ], "feu-follet" => [ 7, 2 ] }.each { |id, (x, z)| b.object("monster", x, z, "monster" => id) }
        b.sign(13, 15, SIGNS["forest"])
        way(b, SOUTH, "route", "The road of dreams", NORTH)
        way(b, WEST, "chanterelle", "Chanterelle-sous-Bois", EAST)
        finish(b, "foret", "La forêt de Brocélidort", spawn: [ 12, 15 ])
      end

      def quatre_vents
        b = meadow("quatre-vents") { |x, z| z == 9 || x == 12 }
        b.object("crossroads", 13, 8)
        b.object("roadblock", 21, 9)
        [ [ 5, 5, 1 ], [ 6, 12, 0 ], [ 16, 6, 3 ] ].each { |x, z, rot| b.object("animals/pegasus", x, z, rot:) }
        { "herbe-bleue" => [ 3, 14 ], "herbe-rouge" => [ 18, 13 ], "herbe-argent" => [ 17, 2 ] }.each { |item, (x, z)| b.object(item, x, z, "item" => item) }
        b.sign(11, 11, SIGNS["winds"])
        way(b, WEST, "route", "The road of dreams", EAST)
        way(b, NORTH, "oreillac", "Oreillac-la-Licorne", SOUTH)
        way(b, SOUTH, "chanterelle", "Chanterelle-sous-Bois", NORTH)
        finish(b, "quatre-vents", "Les Quatre-Vents", spawn: [ 2, 9 ])
      end

      def oreillac
        b = meadow("oreillac") { |x, z| x == 12 && z > 5 || z == 10 && x.between?(4, 20) }
        b.big("unicorn-hall", 12, 3, 3, 2)
        b.big("sheriff-office", 5, 6, 3, 2)
        b.big("unicorn-house", 18, 7, 3, 2)
        b.big("unicorn-house", 5, 13, 3, 2)
        b.object("bed-dream", 19, 13)
        b.sign(13, 14, SIGNS["oreillac"])
        way(b, SOUTH, "quatre-vents", "The four winds", NORTH)
        finish(b, "oreillac", "Oreillac-la-Licorne", spawn: [ 12, 14 ], refuge: true)
      end

      def chanterelle
        b = Builder.new
        b.fill { |x, z| z == 9 && x > 5 || x == 12 && z < 10 || x.between?(8, 15) && z.between?(7, 10) ? "ground/dream-path" : "ground/moss" }
        b.art(ART["chanterelle"], LEGEND)
        [ [ 5, 4 ], [ 18, 4 ], [ 5, 13 ] ].each { |x, z| b.big("mushroom-house", x, z, 3, 3) }
        b.big("mushroom-inn", 17, 13, 3, 3)
        b.object("bed-dream", *CHANTERELLE_BED, "twin" => { "to" => "champignelles", "arrive" => { "x" => France::CHAMPIGNELLES_BED[0] + 1, "z" => France::CHAMPIGNELLES_BED[1] } })
        [ [ 9, 10, 1 ], [ 14, 10, 3 ], [ 11, 5, 0 ] ].each { |x, z, rot| b.object("animals/champignon", x, z, rot:) }
        b.sign(20, 8, SIGNS["chanterelle"])
        way(b, EAST, "foret", "The forest of Brocélidort", WEST)
        way(b, NORTH, "quatre-vents", "The four winds", SOUTH)
        finish(b, "chanterelle", "Chanterelle-sous-Bois", spawn: [ 13, 12 ], refuge: true)
      end

      # Grass, with paths where the block says, and the map's trees and flowers.
      def meadow(slug)
        b = Builder.new
        b.fill { |x, z| yield(x, z) ? "ground/dream-path" : "ground/dream-grass" }
        b.art(ART.fetch(slug), LEGEND)
        b
      end

      # A way out at +from+, arriving +by+ cells inside the other map's +side+.
      def way(b, from, to, label, side, by: 1, needs: nil)
        x, z = side
        arrive = [ x + by * { 0 => 1, 23 => -1 }.fetch(x, 0), z + by * { 0 => 1, 17 => -1 }.fetch(z, 0) ]
        b.portal(*from, to:, label:, arrive:, needs:)
      end

      def finish(b, slug, place, spawn:, refuge: false)
        b.npcs(NPCS.fetch(slug))
        b.map_data(era: "dream", region: "gallia", place: { "text" => place, "lang" => "fr" }, spawn:, refuge:)
      end
    end
  end
end
