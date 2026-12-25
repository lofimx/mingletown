module Pali
  module SeedMap
    # Burgundy, in early winter:
    #   - Dhamma Mahi (mahi): an old holiday camp among oak woods: the main
    #     building with its dining room, the farmhouse and the barn (the
    #     office), ochre pavilions on the lawns, and the wooden hall with
    #     its row of cells;
    #   - Champignelles (champignelles): the village: the church, the
    #     boulangerie, the mairie, the washhouse by the stream, and Gérard's
    #     farm; and an inn, whose bed dreams of its sister village (Gallia).
    module France
      MAHI_ROAD = [ 0, 9 ].freeze # the lane west, to the village
      CHAMPIGNELLES_ROAD = [ 23, 9 ].freeze # the lane east, to the centre
      CHAMPIGNELLES_BED = [ 11, 14 ].freeze # in the inn; its twin is in Chanterelle-sous-Bois (Pali::Dreams)

      MAPS = {
        "mahi" => { name: "Dhamma Mahi", video_mode: "explicit", capacity: nil },
        "champignelles" => { name: "Champignelles", video_mode: "explicit", capacity: nil }
      }.freeze

      SIGNS = {
        "speak" => "Speak French (or Pali)! Everyone here is learning something too. Always begin with bonjour, " \
                   "and don't worry about mistakes.",
        "day" => "The day at the centre: the gong at 4:00, petit-déjeuner (breakfast) at 6:30, déjeuner (lunch) at 11:00, dîner (supper) at 5:00. " \
                 "Phones are handed in at the office, in the barn.",
        "village" => "Champignelles. Speak French (or Pali)! In a shop, say bonjour before anything else. There's a bed at the inn.",
        "paris" => "The road to Paris. (For later.)"
      }.freeze

      NPCS = {
        "mahi" => [ [ "fr_manager", 4, 12, 1 ], [ "fr_cook", 19, 4, 0 ] ],
        "champignelles" => [ [ "fr_baker", 16, 7, 0 ], [ "fr_farmer", 20, 11, 3 ] ]
      }.freeze

      MAHI = <<~ART.lines(chomp: true).freeze
        OOOhOOOhOOOOOhOOOOOOOOOO
        O.......O..............O
        O.....................hO
        O......................O
        O..B...................O
        O......O...............O
        h......................O
        O........O.............h
        O......................O
        ........................
        O......................O
        O.......k..............O
        O......................O
        h......................O
        O.....................bO
        O....................b.O
        O......O...............h
        OOOOhOOOOhOOOOhOOOOOOOOO
      ART
      MAHI_LEGEND = { "O" => "oak-bare", "h" => "hedge", "B" => "bench", "k" => "kyizi", "b" => "birch" }.freeze

      CHAMPIGNELLES = <<~ART.lines(chomp: true).freeze
        OhhhhhhO.OhhhhhhhhhhhOOO
        h......................h
        h.................O....h
        h......................h
        h......................h
        h.................hhhh.h
        h......................h
        h.....c.......v...t....h
        h......................h
        ........................
        h......................h
        h.hhh..................h
        h.......O.............hh
        h......................h
        h......................h
        h........O.......O.....h
        ~~~~~~~~~~~~~~~~~~~~~~~~
        OOhOOOhOOOOhOOOhOOOhOOOO
      ART
      CHAMPIGNELLES_LEGEND = { "O" => "oak-bare", "h" => "hedge", "c" => "car-small", "v" => "bicycle", "t" => "cafe-terrace", "~" => "river" }.freeze

      module_function

      def mahi
        b = Builder.new
        b.fill { |x, z| z == 9 || x == 14 && z.between?(3, 15) || z == 15 && x.between?(9, 18) || x == 9 && z.between?(9, 15) || z == 7 && x.between?(14, 19) ? "ground/lane" : "ground/frost-grass" }
        (9..15).each { |x| b.ground("ground/gravel", x, 3) } # the forecourt
        (1..8).each { |x| (4..8).each { |z| b.ground("ground/gravel", x, z) } } # the farmyard
        [ [ 8, 12 ], [ 8, 13 ], [ 8, 14 ] ].each { b.ground("ground/gravel", *it) }
        b.art(MAHI, MAHI_LEGEND)
        b.big("mahi-main", 12, 1, 5, 2)
        b.big("farmhouse", 2, 2, 3, 2)
        [ [ 11, 5 ], [ 11, 12 ], [ 11, 16 ], [ 19, 16 ] ].each { |x, z| b.big("pavilion", x, z, 3, 1) }
        b.hall("dining-hall-mahi", 19, 4, rot: 0, back: "kitchen", rows: "dining-table-cafe", floor: "ground/tiles")
        b.hall("barn", 5, 13, rot: 1, back: "office-desk", floor: "ground/tiles")
        b.object("phone-locker", 4, 14, rot: 1)
        SeedMap.meditation_hall(b, "mahi", floor: "ground/tiles")
        (15..20).each { |x| b.object("cells-mahi", x, 8) }
        b.object("hall-key", 3, 4, "item" => "hall-key") # on the bench by the farmhouse door
        b.object("animals/crow", 6, 7, rot: 1)
        b.sign(3, 8, SIGNS["speak"])
        b.sign(9, 8, SIGNS["day"])
        b.object("bed", 6, 14, rot: 1) # in the office
        b.npcs(NPCS["mahi"])
        b.portal(*MAHI_ROAD, to: "champignelles", label: "Champignelles", arrive: [ CHAMPIGNELLES_ROAD[0] - 1, CHAMPIGNELLES_ROAD[1] ])
        b.map_data(era: "modern", region: "france", place: "Dhamma Mahi", spawn: [ 2, 9 ])
      end

      def champignelles
        b = Builder.new
        b.fill { |x, z| z == 9 || x == 8 && z < 9 ? "ground/lane" : "ground/frost-grass" }
        (9..17).each { |x| (6..8).each { |z| b.ground("ground/gravel", x, z) } } # the square
        b.art(CHAMPIGNELLES, CHAMPIGNELLES_LEGEND)
        b.big("church-burgundy", 11, 4, 3, 3)
        b.big("boulangerie", 15, 5, 2, 2)
        b.big("mairie", 4, 5, 3, 2)
        b.big("lavoir", 5, 13, 3, 2)
        b.big("farmhouse-stone", 18, 13, 3, 2, rot: 2) # Gérard's, facing the lane
        b.hall("auberge", 12, 13, rot: 2, floor: "ground/tiles")
        b.object("bed", *CHAMPIGNELLES_BED, "twin" => { "to" => "chanterelle", "arrive" => { "x" => Gallia::CHANTERELLE_BED[0], "z" => Gallia::CHANTERELLE_BED[1] + 1 } })
        [ [ 21, 13, 1 ], [ 16, 11, 3 ], [ 21, 10, 0 ] ].each { |x, z, rot| b.object("animals/hen", x, z, rot:) }
        b.object("bench", 12, 7)
        b.object("animals/dog", 17, 10, rot: 3)
        b.sign(9, 1, SIGNS["paris"])
        b.sign(13, 10, SIGNS["village"])
        b.npcs(NPCS["champignelles"])
        b.portal(*CHAMPIGNELLES_ROAD, to: "mahi", label: "Dhamma Mahi", arrive: [ MAHI_ROAD[0] + 1, MAHI_ROAD[1] ])
        b.map_data(era: "modern", region: "france", place: { "text" => "Champignelles", "lang" => "fr" }, spawn: [ 20, 9 ])
      end
    end
  end
end
