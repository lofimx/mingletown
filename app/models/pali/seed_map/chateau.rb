module Pali
  module SeedMap
    # The witch's castle,
    # between the cathedral and the mountain. The road goes by in front of its
    # moat, so nobody has to go in. Its rooms are small maps, with walls only
    # where they don't hide anything (north and west); each has a door to
    # every other room on its floor (DOORS), and a zipline there too:
    #   below  the boot room (bottes), the silly toilet (toilettes), the
    #          kitchen (cuisine), and behind it the garden (jardin)
    #   above  the bedroom (chambre), with the slide; the library (livres);
    #          the potion room (potions)
    #   under  the secret cave (grotte), behind the boot room's hollow wall
    module Chateau
      FLOORS = [ %w[ chateau-bottes chateau-toilettes chateau-cuisine ], %w[ chateau-chambre chateau-livres chateau-potions ] ].freeze

      MAPS = {
        "chateau" => "Le château de la sorcière", "chateau-bottes" => "La salle des bottes", "chateau-toilettes" => "Les toilettes rigolotes", "chateau-cuisine" => "La cuisine de la sorcière",
        "chateau-chambre" => "La chambre de la sorcière", "chateau-livres" => "La bibliothèque", "chateau-potions" => "La salle des potions", "chateau-grotte" => "La grotte secrète", "chateau-jardin" => "Le jardin de la sorcière"
      }.transform_values { { name: it, video_mode: "explicit", capacity: nil } }.freeze

      NPCS = { "chateau" => [ [ "ga_luc", 8, 7, 0 ] ], "chateau-bottes" => [ [ "ga_chateau", 13, 5, 0 ] ] }.freeze

      # Each room's cells, across and down.
      SIZES = {
        "chateau-bottes" => [ 5..18, 5..13 ], "chateau-toilettes" => [ 6..17, 5..12 ], "chateau-cuisine" => [ 5..18, 5..13 ],
        "chateau-chambre" => [ 5..18, 5..13 ], "chateau-livres" => [ 5..18, 5..13 ], "chateau-potions" => [ 5..18, 5..12 ], "chateau-grotte" => [ 5..18, 5..12 ]
      }.freeze

      # Where each room's door to another is: in its north wall (at a column) or its west (at a row).
      DOORS = {
        "chateau-bottes" => { "chateau-toilettes" => [ :north, 7 ], "chateau-cuisine" => [ :north, 16 ] },
        "chateau-toilettes" => { "chateau-bottes" => [ :north, 8 ], "chateau-cuisine" => [ :north, 14 ] },
        "chateau-cuisine" => { "chateau-bottes" => [ :north, 7 ], "chateau-toilettes" => [ :north, 11 ], "chateau-jardin" => [ :north, 17 ] },
        "chateau-chambre" => { "chateau-livres" => [ :north, 6 ], "chateau-potions" => [ :north, 17 ] },
        "chateau-livres" => { "chateau-chambre" => [ :west, 8 ], "chateau-potions" => [ :west, 11 ] },
        "chateau-potions" => { "chateau-chambre" => [ :north, 7 ], "chateau-livres" => [ :north, 16 ] }
      }.freeze

      # Where a zipline or the slide sets you down.
      CUSHIONS = {
        "chateau-bottes" => [ 14, 11 ], "chateau-toilettes" => [ 11, 10 ], "chateau-cuisine" => [ 8, 11 ],
        "chateau-chambre" => [ 11, 11 ], "chateau-livres" => [ 12, 11 ], "chateau-potions" => [ 9, 10 ]
      }.freeze

      STAIRS = [ 17, 12 ].freeze # in the boot room and the library
      BRIDGE = 12 # the drawbridge's column
      TABLE = 3 # how high the kitchen's table is, and
      LEDGE = 2 # the cave's ledge (half cells)

      GROUNDS = <<~ART.lines(chomp: true).freeze
        TTTTTTTTTTTTTTTTTTTTTTTT
        TTTTTTT..........TTTTTTT
        TTTTTT............TTTTTT
        TTTTTT............TTTTTT
        TTTTTT..~~~~.~~~~.TTTTTT
        TTTTT..............TTTTT
        ~~~~~~~~~~~~.~~~~~~~~~~~
        ~~~~~~~~.~~~.~~~~~~~~~~~
        T......................T
        ........................
        T......................T
        T..f...............m...T
        T.......T..............T
        T..................f...T
        T...m.........T........T
        T......................T
        T.f.......f.........T..T
        TTTTTTTTTTTTTTTTTTTTTTTT
      ART

      GARDEN = <<~ART.lines(chomp: true).freeze
        TTTTTTTTTTTTTTTTTTTTTTTT
        T......f...............T
        T..f...................T
        T......................T
        T......................T
        T....................f.T
        T.f....................T
        T......................T
        T......................T
        T......................T
        T..f...................T
        T....................m.T
        T......................T
        T.......f..............T
        T..m...............f...T
        T......................T
        T.f..................f.T
        TTTTTTTTTTTT.TTTTTTTTTTT
      ART

      module_function

      def chateau
        b = outside(GROUNDS) { |x, z| z.between?(6, 7) ? "ground/river" : z == 9 || (x == BRIDGE && z == 8) ? "ground/dream-path" : z.between?(4, 5) && x.between?(6, 17) ? "ground/castle-floor" : "ground/dream-grass" }
        b.big("witch-castle", 12, 2, 9, 3)
        b.object("drawbridge", BRIDGE, 6, "blocks" => true, "bar" => "pont-levis")
        b.object("block", BRIDGE, 7, "bar" => "pont-levis")
        [ 5, 8 ].each { |z| b.object("lever", 13, z, "pulls" => "pont-levis") }
        b.sign(15, 8, Signs.fetch("castle"))
        Gallia.way(b, Gallia::WEST, "cathedrale", Gallia::EAST)
        Gallia.way(b, Gallia::EAST, "montagne", Gallia::WEST)
        b.portal(BRIDGE, 4, to: "chateau-bottes", label: MAPS.dig("chateau-bottes", :name), arrive: [ 10, 12 ])
        finish(b, "chateau", spawn: [ 2, 9 ])
      end

      def chateau_bottes
        b = room("chateau-bottes", "ground/castle-floor", but: [ [ 4, 9 ] ])
        b.ground("ground/castle-floor", 4, 9)
        b.ground("ground/cave", 3, 9)
        b.object("hollow-wall", 4, 9, rot: 1, "bar" => "mur")
        b.object("fireman-pole", 3, 9, "bar" => "mur")
        b.portal(3, 9, to: "chateau-grotte", label: MAPS.dig("chateau-grotte", :name), arrive: [ 8, 8 ])
        b.big("boot-shelf", 10, 5, 3, 1)
        ladder(b, 9..11)
        b.object("fleur-sechee", 11, 5, "item" => "fleur-sechee", "level" => 4, "high" => true, "plenty" => true)
        b.object("sewing-table", 9, 9)
        b.object("hat-pile", 18, 7)
        b.object("fabric-rolls", 7, 9)
        b.object("doormat", 10, 13)
        b.portal(10, 13, to: "chateau", label: MAPS.dig("chateau", :name), arrive: [ BRIDGE, 5 ])
        stairs(b, "chateau-livres")
        b.object("open-book", 6, 12, "sign" => { "text" => Signs.fetch("boots"), "dynamic" => false })
        finish(b, "chateau-bottes", spawn: [ 10, 12 ])
      end

      def chateau_toilettes
        b = room("chateau-toilettes", "ground/castle-tiles")
        b.object("silly-toilet", 11, 5)
        b.object("paper-lever", 12, 5, "shows" => { "x" => 11, "z" => 6 })
        b.object("paper-rolls", 11, 6)
        b.object("coin-bath", 7, 9)
        b.object("bubble-shower", 16, 7, "shows" => { "x" => 15, "z" => 7 })
        b.object("bubbles", 15, 7)
        b.object("open-book", 9, 6, "sign" => { "text" => Signs.fetch("silly-toilet"), "dynamic" => false })
        finish(b, "chateau-toilettes", spawn: [ 11, 10 ])
      end

      # The high table is walked on: its top's inner cells are ground, and what's on its edge is in reach only from up there.
      def chateau_cuisine
        table = (12..16).to_a.product((6..9).to_a)
        top = (13..15).to_a.product((7..8).to_a)
        b = room("chateau-cuisine", "ground/castle-boards")
        table.each { |x, z| b.object("block", x, z) unless top.include?([ x, z ]) }
        table.each { |x, z| b.ground("ground/table-top", x, z)["level"] = TABLE }
        b.object("high-table", 14, 7)
        b.object("trampoline", 9, 8, "hop" => { "x" => 13, "z" => 8 })
        up = { "level" => TABLE, "high" => true }
        b.object("springboard", 12, 8, "hop" => { "x" => 8, "z" => 11 }, **up)
        b.object("teapot", 14, 6, "shows" => { "x" => 13, "z" => 6 }, **up)
        b.object("genie", 13, 6, "level" => TABLE)
        { "the-sorciere" => [ 15, 6 ], "bretzel" => [ 16, 7 ], "pomme-amour" => [ 16, 8 ], "bonbon-mais" => [ 14, 9 ] }.each { |item, (x, z)| b.object(item, x, z, "item" => item, "plenty" => true, **up) }
        b.object("witch-oven", 9, 5)
        b.object("placard", 5, 9, rot: 1)
        finish(b, "chateau-cuisine", spawn: [ 8, 11 ])
      end

      def chateau_chambre
        b = room("chateau-chambre", "ground/castle-boards")
        b.object("bed-stars", 9, 6)
        b.object("bed-moons", 13, 6)
        b.object("stuffie", 11, 5)
        b.object("witch-chest", 15, 5)
        b.object("slide", 15, 10, "glide" => ways(FLOORS.first))
        finish(b, "chateau-chambre", spawn: [ 11, 11 ])
      end

      def chateau_livres
        b = room("chateau-livres", "ground/castle-boards")
        b.big("bookcase-cool", 8, 5, 3, 1)
        b.big("bookcase-warm", 11, 5, 3, 1)
        ladder(b, 7..12)
        b.object("grimoire", 12, 5, "item" => "grimoire", "level" => 4, "high" => true)
        b.object("armchair", 9, 9)
        { "crocodiles" => [ 15, 5 ], "gems" => [ 17, 5 ], "animals" => [ 6, 13 ] }.each { |text, (x, z)| b.object("open-book", x, z, "sign" => { "text" => Signs.fetch(text), "dynamic" => false }) }
        stairs(b, "chateau-bottes")
        finish(b, "chateau-livres", spawn: [ 12, 11 ])
      end

      def chateau_potions
        b = room("chateau-potions", "ground/castle-floor")
        b.object("cauldron", 11, 8)
        b.object("mortar-table", 14, 9)
        [ 10, 13 ].each { |x| b.object("herb-rope", x, 5) }
        b.object("lavande", 12, 5, "item" => "lavande", "level" => 1, "plenty" => true)
        [ [ 5, 11 ], [ 18, 6 ] ].each { |x, z| b.object("lantern-plant", x, z) }
        b.object("amour-en-cage", 18, 7, "item" => "amour-en-cage", "plenty" => true)
        b.object("open-book", 15, 6, "sign" => { "text" => Signs.fetch("recipe"), "dynamic" => false })
        finish(b, "chateau-potions", spawn: [ 9, 10 ])
      end

      # The ledge, too: two steps of crystal go up to it and down again, and the ruby's pillar stands on it.
      def chateau_grotte
        b = room("chateau-grotte", "ground/cave", wall: "cave-wall")
        ledge = (14..18).to_a.product((5..7).to_a) - [ [ 15, 7 ], [ 16, 7 ] ] # but where the crystals go up to it
        ledge.each { |x, z| b.ground("ground/ledge", x, z)["level"] = LEDGE }
        [ [ 14, 5 ], [ 14, 6 ], [ 14, 7 ], [ 17, 7 ], [ 18, 5 ], [ 18, 6 ], [ 18, 7 ] ].each { |x, z| b.object("ledge-rock", x, z) }
        b.object("crystal-steps", 15, 7, "hop" => { "x" => 15, "z" => 6 })
        b.object("crystal-slope", 16, 7, "hop" => { "x" => 16, "z" => 8 }, "high" => true)
        b.object("pedestal-tall", 16, 5)
        b.object("rubis-sorciere", 16, 5, "item" => "rubis-sorciere", "level" => 6, "high" => true)
        { "pedestal-diamond" => [ 9, 6 ], "pedestal-amethyst" => [ 12, 10 ], "pedestal-gold" => [ 7, 11 ] }.each { |gem, (x, z)| b.object(gem, x, z) }
        [ [ 11, 5 ], [ 5, 6 ], [ 15, 11 ], [ 10, 12 ], [ 18, 10 ] ].each { |x, z| b.object("gem-stalagmite", x, z) }
        b.object("fireman-pole", 8, 7)
        b.object("ladder", 5, 9, rot: 1)
        b.portal(5, 9, to: "chateau-bottes", label: MAPS.dig("chateau-bottes", :name), arrive: [ 5, 9 ])
        finish(b, "chateau-grotte", spawn: [ 8, 8 ])
      end

      def chateau_jardin
        b = outside(GARDEN) { |x, z| x == 12 && z > 9 ? "ground/dream-path" : "ground/dream-grass" }
        b.big("giant-tree", 17, 6, 3, 3)
        [ [ 14, 4 ], [ 20, 8 ], [ 15, 9 ] ].each { |x, z| b.object("hanging-vines", x, z) }
        [ [ 5, 5 ], [ 9, 12 ], [ 18, 12 ], [ 7, 8 ] ].each { |x, z| b.object("lichen-rock", x, z) }
        [ [ 5, 12 ], [ 6, 13 ], [ 4, 13 ] ].each { |x, z| b.object("pumpkin", x, z) }
        b.object("acorn", 14, 8)
        b.portal(12, 17, to: "chateau-cuisine", label: MAPS.dig("chateau-cuisine", :name), arrive: [ 17, 5 ])
        finish(b, "chateau-jardin", spawn: [ 12, 15 ])
      end

      # A room's floor, its two walls (but for the cells in +but+) and doors, and its zipline and cushion.
      def room(slug, floor, wall: "castle-wall", but: [])
        xs, zs = SIZES.fetch(slug)
        b = Builder.new
        xs.each { |x| zs.each { |z| b.ground(floor, x, z) } }
        doors = DOORS.fetch(slug, {}).map { |to, (side, at)| [ to, side == :north ? [ at, zs.first - 1 ] : [ xs.first - 1, at ], side == :north ? 0 : 1 ] }
        gaps = but + doors.map { it[1] }
        (xs.first - 1..xs.last).each { |x| b.object(wall, x, zs.first - 1) unless gaps.include?([ x, zs.first - 1 ]) }
        zs.each { |z| b.object(wall, xs.first - 1, z, rot: 1) unless gaps.include?([ xs.first - 1, z ]) }
        doors.each do |to, (x, z), rot|
          b.ground(floor, x, z)
          b.object("castle-door", x, z, rot:)
          b.portal(x, z, to:, label: MAPS.dig(to, :name), arrive: inside(to, slug))
        end
        if (floor_of = FLOORS.find { it.include?(slug) })
          b.object("cushion-green", *CUSHIONS.fetch(slug))
          b.object("zipline", xs.last, 9, "glide" => ways(floor_of - [ slug ]))
        end
        b
      end

      # Just inside +slug+, by its door to +from+.
      def inside(slug, from)
        return [ 12, 16 ] if slug == "chateau-jardin"

        xs, zs = SIZES.fetch(slug)
        side, at = DOORS.fetch(slug).fetch(from)
        side == :north ? [ at, zs.first ] : [ xs.first, at ]
      end

      # Ways to +rooms+, each onto its cushion.
      def ways(rooms) = rooms.map { { "to" => it, "label" => MAPS.dig(it, :name), "arrive" => { "x" => CUSHIONS.fetch(it)[0], "z" => CUSHIONS.fetch(it)[1] } } }

      # The ladder along +columns+ of the shelves on the north wall: it takes up their whole row.
      def ladder(b, columns)
        b.object("rolling-ladder", columns.first, 6, "rail" => [ columns.first, columns.last ])
        columns.drop(1).each { |x| b.object("block", x, 6) }
      end

      def stairs(b, to)
        b.object("spiral-stairs", *STAIRS)
        b.portal(*STAIRS, to:, label: MAPS.dig(to, :name), arrive: [ STAIRS[0] - 1, STAIRS[1] ])
      end

      def outside(rows)
        b = Builder.new
        b.fill { |x, z| yield(x, z) }
        b.art(rows.map { it.tr("~", ".") }, Gallia::LEGEND)
        rows.each_with_index { |row, z| row.each_char.with_index { |c, x| b.object("block", x, z) if c == "~" } }
        b
      end

      def finish(b, slug, spawn:)
        NPCS.fetch(slug, []).each { |id, x, z, rot| b.object("npc", x, z, rot:, "npc" => id) }
        b.map_data(era: "dream", region: "gallia", place: { "text" => MAPS.dig(slug, :name), "lang" => "fr" }, spawn:, refuge: "cathedrale")
      end
    end
  end
end
