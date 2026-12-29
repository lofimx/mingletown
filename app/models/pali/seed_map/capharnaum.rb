module Pali
  module SeedMap
    # The rest of Gallia (plans/2026-12-25-insomnia-capharnaum.md), east of the
    # four winds:
    #   - the troll's bridge (pont), and the gate of Capharnaüm (portes), whose
    #     guards want a passport on the way in;
    #   - the city: the bazaar (bazar), the alleys with their shops (ruelles),
    #     the circus (cirque), and the cathedral with its graveyard
    #     (cathedrale), where anyone out of hearts beyond here wakes up;
    #   - the mountain (montagne), and two ways on: the caves (grottes), whose
    #     gates open only when what guards them is beaten, to the great
    #     dragon's lair (antre); and the stairs (escaliers), all bells and
    #     riddles, to the phoenix's temple (temple).
    module Capharnaum
      EAST, WEST, NORTH, SOUTH = Gallia::EAST, Gallia::WEST, Gallia::NORTH, Gallia::SOUTH
      GRAVEYARD = [ 18, 12 ].freeze # where you wake, outside the cathedral
      LAIR = [ 13, 9 ].freeze # the great dragon's

      MAPS = {
        "pont" => "Le pont de Péage", "portes" => "Les portes de Capharnaüm", "bazar" => "Capharnaüm, le bazar", "ruelles" => "Capharnaüm, les ruelles",
        "cirque" => "Capharnaüm, le cirque", "cathedrale" => "Capharnaüm, la cathédrale", "montagne" => "La montagne", "grottes" => "Les grottes",
        "antre" => "L'antre du Graoully", "escaliers" => "Les mille marches", "temple" => "Le temple du phénix"
      }.transform_values { { name: it, video_mode: "explicit", capacity: nil } }.freeze

      NPCS = {
        "pont" => [ [ "ga_peage", 12, 8, 3 ] ],
        "portes" => [ [ "ga_garde", 17, 8, 3 ], [ "ga_gardemanger", 17, 10, 3 ] ],
        "bazar" => [ [ "ga_suzette", 6, 12, 1 ], [ "ga_gratin", 17, 5, 0 ], [ "ga_aubergine", 7, 5, 0 ], [ "ga_renard", 15, 12, 3 ], [ "ga_gigue", 11, 7, 0 ] ],
        "ruelles" => [ [ "ga_enclume", 4, 5, 0 ], [ "ga_bric", 9, 5, 0 ], [ "ga_vermicelle", 13, 5, 0 ], [ "ga_chouette", 18, 5, 0 ] ],
        "cirque" => [ [ "ga_loyal", 10, 9, 0 ], [ "ga_patatras", 16, 11, 3 ] ],
        "cathedrale" => [ [ "ga_quasi", 10, 7, 0 ] ],
        "montagne" => [ [ "ga_pentu", 9, 7, 0 ] ],
        "grottes" => [],
        "antre" => [ [ "ga_graoully", 16, 8, 3 ] ],
        "escaliers" => [ [ "ga_enigme", 14, 5, 3 ] ],
        "temple" => [ [ "ga_cendrillon", 12, 7, 0 ] ]
      }.freeze

      # Who's about: [model, x, z, rot], in everyone's way.
      CROWDS = {
        "portes" => [ [ "badaud", 15, 11, 1 ], [ "passante", 13, 11, 1 ], [ "lapereau", 12, 11, 1 ], [ "badaud", 11, 8, 1 ], [ "champignon", 9, 11, 1 ] ],
        "bazar" => [ [ "badaud", 9, 10, 1 ], [ "passante", 13, 7, 3 ], [ "badaud", 18, 7, 0 ], [ "champignon", 8, 15, 0 ], [ "lapereau", 9, 6, 1 ], [ "passante", 4, 7, 3 ], [ "badaud", 15, 10, 0 ], [ "lapereau", 14, 11, 3 ],
                     [ "passante", 7, 11, 3 ], [ "badaud", 7, 13, 3 ], [ "champignon", 17, 10, 1 ], [ "badaud", 19, 11, 1 ], [ "passante", 18, 13, 2 ], [ "lapereau", 5, 6, 0 ], [ "passante", 9, 2, 1 ], [ "badaud", 14, 3, 3 ], [ "lapereau", 20, 13, 0 ] ],
        "ruelles" => [ [ "badaud", 12, 8, 1 ], [ "passante", 13, 9, 2 ], [ "badaud", 16, 9, 2 ], [ "lapereau", 15, 10, 2 ], [ "champignon", 17, 8, 3 ], [ "passante", 7, 8, 1 ], [ "badaud", 3, 9, 1 ], [ "lapereau", 10, 6, 0 ], [ "passante", 13, 13, 0 ] ],
        "cirque" => [ [ "badaud", 12, 12, 2 ], [ "passante", 9, 12, 2 ], [ "badaud", 14, 13, 2 ], [ "lapereau", 11, 13, 2 ], [ "lapereau", 10, 12, 2 ], [ "champignon", 13, 13, 2 ], [ "passante", 18, 9, 3 ], [ "badaud", 7, 9, 1 ] ],
        "cathedrale" => [ [ "passante", 8, 11, 1 ], [ "badaud", 5, 8, 1 ], [ "champignon", 15, 7, 3 ] ]
      }.freeze

      LEGEND = Gallia::LEGEND.merge(
        "#" => "cave-wall", "s" => "stalagmite", "x" => "crystal", "o" => "bones", "^" => "crag", "A" => "snow-crag", "B" => "brazier", "k" => "crates", "i" => "street-lamp",
        "r" => "railings", "+" => "tomb-cross", "n" => "tombstone", "O" => "cloud", "I" => "column", "e" => "terrace", "b" => "circus-ball",
        "1" => "stall-fruit", "2" => "stall-cloth", "3" => "stall-fish", "4" => "stall-cheese"
      ).freeze

      # Turned, or only in the way: a city's wall, along x (W) and z (V), and its railings along z (R); a river (~).
      TURNED = { "W" => [ "city-wall", 0 ], "V" => [ "city-wall", 1 ], "R" => [ "railings", 1 ], "~" => [ "block", 0 ] }.freeze

      ART = {
        "pont" => <<~ART,
          TTTTTTTTTT~~~~TTTTTTTTTT
          T...f.....~~~~.......f.T
          T.........~~~~.........T
          T....T....~~~~....T....T
          T.........~~~~.........T
          T.........~~~~.........T
          T.f.......~~~~......f..T
          T.........~~~~.........T
          T......................T
          ........................
          T......................T
          T.........~~~~.........T
          T...m.....~~~~....f....T
          T.........~~~~.........T
          T.....T...~~~~.........T
          T.........~~~~......T..T
          T..f......~~~~...m.....T
          TTTTTTTTTT~~~~TTTTTTTTTT
        ART
        "portes" => <<~ART,
          TTTTTTTTTTTTTTTTTTTTVkkT
          T...f...............V..R
          T...................V..R
          T.....T....f........V..R
          T...................V..R
          T...................V..R
          T..f................V..R
          T...................V..R
          T.......................
          ........................
          T.......................
          T...................V..R
          T....f..............V..R
          T.........T.........V..R
          T...............f...V..R
          T...................V..R
          T.......f...........V..R
          TTTTTTTTTTTTTTTTTTTTVrrr
        ART
        "bazar" => <<~ART,
          WWWWWWWWWWWW.WWWWWWWWWWW
          V..k...k......3.1...k..R
          V.i.................k.iR
          V.........2.........1..R
          V.........4..1......4..R
          V......................R
          V..1.................2.R
          V..3.................3.R
          V......................R
          ........................
          V......................R
          V..3.....4.1.2......4..R
          V.........k............R
          V........i....i........R
          V..4.....1.....2..3....R
          V...2....k.....k...1...R
          V..i.....2k...k4...i...R
          rrrrrrrrrrrr.rrrrrrrrrrr
        ART
        "ruelles" => <<~ART,
          WWWWWWWWWWWWWWWWWWWWWWWW
          V......................R
          V......................R
          V......................R
          V.k...................kR
          V......................R
          V......................R
          Vk.....................R
          V......................R
          V......................R
          V.i....................R
          V......................R
          V.k....................R
          Vk.....................R
          V.........i...i........R
          Vk..k..................R
          Vkk..k..k.............kR
          rrrrrrrrrrrr.rrrrrrrrrrr
        ART
        "cirque" => <<~ART,
          WWWWWWWWWWWW.WWWWWWWWWWW
          V..l................l..R
          V......................R
          V......................R
          V......................R
          V..l................l..R
          V......................R
          V......................R
          V......................R
          V....b.................R
          V......................R
          V..l................l..R
          V......................R
          V........b.............R
          V.................b....R
          V..k...................R
          V..kk.....l...l.....k..R
          rrrrrrrrrrrrrrrrrrrrrrrr
        ART
        "cathedrale" => <<~ART,
          WWWWWWWWWWWWWWWWWWWWWWWW
          V......................R
          V..N................N..R
          V......................R
          V......................R
          V......................R
          V.....i..........i.....R
          V......................R
          V......................R
          ........................
          V............rr.rrrrrrrR
          V....................n.R
          V.............+........R
          V...i..............+...R
          V.............n........R
          V................n...N.R
          V.............N....+...R
          rrrrrrrrrrrrrrrrrrrrrrrr
        ART
        "montagne" => <<~ART,
          AAAAAAAAAA^^.^^AAAAAAAAA
          A.........^...^........A
          A..............^.......A
          A...^..................A
          A..................^...A
          A.........^...^........A
          ^......................A
          ^......................^
          ^......................^
          ........................
          ^......................^
          ^....^.................^
          ^..........^...........A
          A...................^..A
          A.......^..............A
          A...............^......A
          A..^.......^...........A
          AAAAAAAAAAAAAAAAAAAAAAAA
        ART
        "grottes" => <<~ART,
          ########################
          ########################
          ##########x....x########
          ########s........s######
          ########..........######
          ########..........######
          ##....##..........######
          #......#.........##...##
          #......#.........#.....#
          ........................
          #......#.........#.....#
          #s.....#.........##...##
          ##....##..........######
          ########..........######
          ########o........s######
          ##########x....#########
          ########################
          ########################
        ART
        "antre" => <<~ART,
          ########################
          ####################x###
          ###.B..............B.###
          ##....................##
          #......................#
          #s....................s#
          #......................#
          #......................#
          #......................#
          .......................#
          #......................#
          #......................#
          #s.....................#
          #.....................##
          ##..o................###
          ###..B............B..###
          #####x.....o......x#####
          ########################
        ART
        "escaliers" => <<~ART,
          OOOOOOOOOOOO.OOOOOOOOOOO
          OOOOOOO..........OOOOOOO
          OOOOOO............OOOOOO
          OOOOO..I........I..OOOOO
          OOOOO..............OOOOO
          OOOOO..............OOOOO
          OOOOO..I........I..OOOOO
          OOOOO..............OOOOO
          ^^^^^^^^^^^^.^^^^^^^^^^^
          OOO..................OOO
          OOO..................OOO
          OOO..................OOO
          OOO..................OOO
          OOOO................OOOO
          OOOOO..............OOOOO
          OOOOOO....I...I...OOOOOO
          OOOOOOOO........OOOOOOOO
          OOOOOOOOOOOO.OOOOOOOOOOO
        ART
        "temple" => <<~ART
          OOOOOOOOOOOOOOOOOOOOOOOO
          OOOOO..............OOOOO
          OOOO................OOOO
          OOO..................OOO
          OOO..................OOO
          OOO..................OOO
          OOO.....B.......B....OOO
          OOO..................OOO
          OOO..................OOO
          OOO.....I.......I....OOO
          OOOO................OOOO
          OOOO................OOOO
          OOOOO...I.......I..OOOOO
          OOOOOO............OOOOOO
          OOOOOOO..........OOOOOOO
          OOOOOOOOO......OOOOOOOOO
          OOOOOOOOOO....OOOOOOOOOO
          OOOOOOOOOOOO.OOOOOOOOOOO
        ART
      }.transform_values { it.lines(chomp: true).freeze }.freeze

      module_function

      def pont
        b = place("pont") { |x, z| x.between?(10, 13) ? (z.between?(8, 10) ? "ground/boards" : "ground/river") : road?(z) ? "ground/dream-path" : "ground/dream-grass" }
        (10..13).each { |x| b.object("bridge-rail", x, 10) }
        [ 10, 11, 13 ].each { |x| b.object("bridge-rail", x, 8, rot: 2) } # the troll leans on the other
        b.object("kettle", 15, 6)
        b.sign(8, 8, Signs.fetch("bridge"))
        Gallia.way(b, WEST, "quatre-vents", EAST)
        Gallia.way(b, EAST, "portes", WEST, needs: %w[ caillou ])
        finish(b, "pont", "Le pont de Péage", spawn: [ 2, 9 ])
      end

      def portes
        b = place("portes") { |x, z| x >= 20 ? "ground/cobble" : road?(z) ? "ground/dream-path" : "ground/dream-grass" }
        b.object("capharnaum-gate", 20, 9)
        [ 8, 10 ].each { |z| b.object("block", 20, z) }
        b.object("crates", 16, 5)
        b.sign(14, 8, Signs.fetch("gate"))
        Gallia.way(b, WEST, "pont", EAST)
        Gallia.way(b, EAST, "bazar", WEST, needs: %w[ passeport ])
        finish(b, "portes", "Les portes de Capharnaüm", spawn: [ 2, 9 ])
      end

      def bazar
        b = place("bazar") { |x, z| road?(z) || x == 12 ? "ground/cobble" : "ground/plaza" }
        b.big("hotel-aubergine", 6, 3, 3, 2)
        b.big("gratin", 17, 3, 3, 2)
        b.object("bed-dream", 3, 4)
        b.object("crepe-stand", 5, 12, rot: 1)
        [ [ 14, 6 ], [ 16, 7 ], [ 19, 6 ] ].each { |x, z| b.object("terrace", x, z) }
        [ [ 8, 5 ], [ 12, 2 ] ].each { |x, z| b.object("laundry", x, z) }
        b.sign(2, 8, Signs.fetch("bazaar"))
        Gallia.way(b, WEST, "portes", EAST)
        Gallia.way(b, NORTH, "ruelles", SOUTH)
        Gallia.way(b, SOUTH, "cirque", NORTH)
        Gallia.way(b, EAST, "cathedrale", WEST)
        finish(b, "bazar", "Capharnaüm", spawn: [ 2, 9 ], refuge: true)
      end

      def ruelles
        b = place("ruelles") { "ground/cobble" }
        b.big("smithy", 4, 2, 3, 2)
        b.object("anvil", 6, 5)
        b.big("bric-a-brac", 9, 2, 3, 2)
        b.big("ver-livre", 14, 2, 3, 2)
        b.object("stage", 14, 7)
        b.big("tome-de-chevre", 19, 2, 3, 2)
        b.object("story-book", 20, 5)
        b.object("easel", 20, 8)
        b.object("gallery", 22, 7, rot: 3)
        b.big("house-rose", 4, 12, 3, 2)
        b.big("house-honey", 8, 12, 3, 2)
        b.big("house-teal", 16, 12, 3, 2)
        b.big("house-rose", 20, 12, 3, 2)
        b.big("house-honey", 17, 15, 3, 2)
        [ [ 6, 10 ], [ 6, 13 ], [ 10, 12 ], [ 18, 11 ] ].each { |x, z| b.object("laundry", x, z) }
        (11..13).each { |x| b.object("stairs", x, 12) }
        b.object("nez-rouge", 2, 14, "item" => "nez-rouge")
        b.sign(11, 11, Signs.fetch("alleys"))
        Gallia.way(b, SOUTH, "bazar", NORTH)
        finish(b, "ruelles", "Capharnaüm", spawn: [ 12, 15 ], refuge: "bazar")
      end

      def cirque
        b = place("cirque") { |x, z| x == 12 && z < 4 ? "ground/cobble" : Math.hypot(x - 12, z - 10) < 7 ? "ground/sawdust" : "ground/plaza" }
        b.big("big-top", 12, 5, 5, 4)
        b.object("cannon", 6, 12, rot: 1)
        b.sign(14, 2, Signs.fetch("circus"))
        Gallia.way(b, NORTH, "bazar", SOUTH)
        finish(b, "cirque", "Capharnaüm", spawn: [ 13, 3 ], refuge: "bazar")
      end

      def cathedrale
        b = place("cathedrale") { |x, z| x > 12 && z > 9 ? "ground/moss" : road?(z) || x.between?(11, 13) ? "ground/cobble" : "ground/plaza" }
        b.big("cathedral", 12, 3, 5, 4)
        (11..16).each { |z| b.object("railings", 13, z, rot: 1) unless z == 13 }
        b.object("bed-dream", 7, 14)
        b.object("toile", 21, 16, "item" => "toile")
        b.sign(17, 12, Signs.fetch("graves"))
        Gallia.way(b, WEST, "bazar", EAST)
        Gallia.way(b, EAST, "chateau", WEST) # the witch's castle, on the way to the mountain
        finish(b, "cathedrale", "Capharnaüm", spawn: [ 2, 9 ], refuge: true, wake: GRAVEYARD)
      end

      def montagne
        b = place("montagne") { |x, z| z < 4 && x != 12 ? "ground/snow" : "ground/crag" }
        b.object("cave-mouth", 22, 9, rot: 3, "blocks" => false)
        (1..3).each { |z| b.object("stairs", 12, z) }
        b.object("charbon", 19, 15, "item" => "charbon")
        b.object("plume-noire", 3, 2, "item" => "plume-noire")
        b.object("monster", 18, 13, "monster" => "loup")
        b.object("monster", 6, 14, "monster" => "chauve-souris")
        b.sign(11, 7, Signs.fetch("mountain"))
        Gallia.way(b, WEST, "chateau", EAST)
        Gallia.way(b, EAST, "grottes", WEST, needs: %w[ lanterne ])
        Gallia.way(b, NORTH, "escaliers", SOUTH, needs: %w[ enigmes ])
        finish(b, "montagne", "La montagne", spawn: [ 2, 9 ], refuge: "cathedrale")
      end

      # Three caves, each shut by an iron gate until its monster is beaten.
      def grottes
        b = place("grottes") { "ground/cave" }
        { "chauve-souris" => [ [ 5, 8 ], [ 7, 9 ] ], "gargouille" => [ [ 12, 8 ], [ 17, 9 ] ], "spectre" => [ [ 20, 9 ], [ 22, 9 ] ] }.each do |id, ((x, z), gate)|
          b.object("monster", x, z, "monster" => id)
          b.object("iron-gate", *gate, rot: 1, "guard" => { "x" => x, "z" => z })
        end
        Gallia.way(b, WEST, "montagne", EAST, by: 2) # outside the cave's mouth
        Gallia.way(b, EAST, "antre", WEST, needs: %w[ clochette ])
        finish(b, "grottes", "Les grottes", spawn: [ 1, 9 ], refuge: "cathedrale")
      end

      def antre
        x, z = LAIR
        b = place("antre") { |gx, gz| Math.hypot(gx - 19, gz - 5) < 4.2 || Math.hypot(gx - 6, gz - 14) < 2.4 ? "ground/lava" : "ground/cave" }
        b.big("hoard", 20, 6, 3, 3)
        b.object("monster", x, z, "monster" => "graoully")
        b.sign(2, 8, Signs.fetch("lair"))
        Gallia.way(b, WEST, "grottes", EAST, by: 2) # inside the last gate
        finish(b, "antre", "L'antre du Graoully", spawn: [ 1, 9 ], refuge: "cathedrale", awaits: { "ga_graoully" => { "x" => x, "z" => z } })
      end

      def escaliers
        b = place("escaliers") { "ground/marble" }
        { "bell-star" => [ 6, "etoile" ], "bell-sun" => [ 10, "soleil" ], "bell-moon" => [ 17, "lune" ] }.each { |model, (x, note)| b.object(model, x, 10, "note" => note) }
        b.object("stone-door", 12, 8, "tune" => %w[ soleil lune etoile ])
        [ 1, 2, 9, 14, 16 ].each { |z| b.object("stairs", 12, z) }
        b.sign(14, 10, Signs.fetch("bells"))
        Gallia.way(b, SOUTH, "montagne", NORTH)
        Gallia.way(b, NORTH, "temple", SOUTH, needs: %w[ plume cle-ciel ])
        finish(b, "escaliers", "Les mille marches", spawn: [ 12, 15 ], refuge: "cathedrale")
      end

      def temple
        b = place("temple") { "ground/marble" }
        b.big("phoenix-temple", 12, 3, 5, 3)
        Gallia.way(b, SOUTH, "escaliers", NORTH)
        finish(b, "temple", "Le temple du phénix", spawn: [ 12, 15 ], refuge: "cathedrale")
      end

      def road?(z) = z == 9

      # The map's art, on the ground the block gives for each cell.
      def place(slug)
        b = Builder.new
        b.fill { |x, z| yield(x, z) }
        rows = ART.fetch(slug)
        b.art(rows.map { it.gsub(/[#{TURNED.keys.join}]/, ".") }, LEGEND)
        rows.each_with_index { |row, z| row.each_char.with_index { |c, x| (model, rot = TURNED[c]) && b.object(model, x, z, rot:) } }
        b
      end

      def finish(b, slug, place, spawn:, refuge: false, wake: nil, awaits: {})
        NPCS.fetch(slug).each { |id, x, z, rot| b.object("npc", x, z, rot:, "npc" => id, **(awaits[id] ? { "awaits" => awaits[id] } : {})) }
        CROWDS.fetch(slug, []).each { |who, x, z, rot| b.object("animals/#{who}", x, z, rot:) }
        b.map_data(era: "dream", region: "gallia", place: { "text" => place, "lang" => "fr" }, spawn:, refuge:, wake:)
      end
    end
  end
end
