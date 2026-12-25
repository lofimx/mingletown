module Pali
  module SeedMap
    # Québec, in early winter:
    #   - Dhamma Suttama (suttama): a centre in its own wooded valley. The
    #     drive comes up from the south between snowbanks to the main
    #     building; the dining hall is west of the lawn, the meditation hall
    #     east, the residences behind, the men's and the women's kept apart
    #     by fences; the office by the drive, and a garden of chairs among
    #     the pines, where Mathieu left his tuque;
    #   - Montebello (montebello): the village on the Ottawa River: the
    #     church with its silver steeple, the dépanneur at the crossroads,
    #     and the road north to the centre.
    module Quebec
      SUTTAMA_ROAD = [ 11, 17 ].freeze # the drive's foot, down to the village
      MONTEBELLO_ROAD = [ 19, 0 ].freeze # the road north, up to the centre

      MAPS = {
        "suttama" => { name: "Dhamma Suttama", video_mode: "explicit", capacity: nil },
        "montebello" => { name: "Montebello", video_mode: "explicit", capacity: nil }
      }.freeze

      SIGNS = {
        "speak" => "Speak French (or Pali)! Everyone here is learning something too. Say hello (bonjour, or just salut), " \
                   "tell people your name, and don't worry about mistakes.",
        "day" => "The day at the centre: the gong at 4:00, déjeuner (breakfast) at 6:30, dîner (lunch) at 11:00, souper (supper) at 5:00. " \
                 "Phones are handed in at the office.",
        "village" => "Montebello. Speak French (or Pali)! The centre is five kilometres north, up the main road. There's a bed at the inn, across the road.",
        "suttama" => "Dhamma Suttama, 5 km",
        "montreal" => "The road to Montréal. (For later.)"
      }.freeze

      NPCS = {
        "suttama" => [ [ "qc_manager", 3, 12, 1 ], [ "qc_cook", 5, 6, 0 ], [ "qc_server", 10, 4, 0 ] ], # Josée in her office, Jean-Robert in his kitchen, Mathieu by the woodpile
        "montebello" => [ [ "qc_shopkeeper", 15, 8, 0 ], [ "qc_snackbar", 22, 8, 0 ], [ "qc_kid", 8, 12, 3 ], [ "qc_newcomer", 17, 10, 2 ] ]
      }.freeze

      SUTTAMA = <<~ART.lines(chomp: true).freeze
        WsWWbWsWWsWWWsWWbWWsWWsW
        W.......f.....f.......bW
        s.......f.....f........W
        W......................s
        W........o.............W
        s........m...m.........W
        W......................W
        W........m...m.........W
        s......................W
        W.............k....c...s
        W.www.www.p...........WW
        W.........n.n..a.W.a...s
        s......................W
        W.....................bW
        W........mn.nm.a.a.....W
        s.........n.n....W.....s
        W.W.s.W..mn.xm..W..s..bW
        WsWWsWWsWWn.nWWsWWWsWWsW
      ART
      SUTTAMA_LEGEND = {
        "W" => "white-pine-snow", "s" => "spruce-snow", "m" => "maple-bare", "b" => "birch", "n" => "snowbank", "f" => "privacy-fence",
        "w" => "stone-wall", "a" => "adirondack-chair", "c" => "cubby-shelf", "k" => "kyizi", "o" => "woodpile", "p" => "pickup", "x" => "mailbox"
      }.freeze

      MONTEBELLO = <<~ART.lines(chomp: true).freeze
        WsWWWsWWWsWWWWsWWWn.nsWW
        W.........m............W
        s.................n.n..W
        W........m...m....n.n..s
        W.................n.n..W
        W........m...m....n....W
        s......................W
        W.............b........W
        ........................
        ........................
        ..................S.....
        s.nn..nnn.n......n..nnnW
        W......o.........m.....s
        W.........m........b...W
        W.b.....c...........m..W
        ~~~~~~~~~~~~~~~~~~~~~~~~
        ~~~~~~~~~~~~~~~~~~~~~~~~
        WsWWsWWsWWsWWWWsWWWsWWsW
      ART
      MONTEBELLO_LEGEND = {
        "W" => "white-pine-snow", "s" => "spruce-snow", "m" => "maple-bare", "b" => "birch", "n" => "snowbank", "S" => "stop-sign",
        "o" => "snowman", "c" => "canoe", "~" => "river"
      }.freeze

      module_function

      def suttama
        b = Builder.new
        b.fill { |x, z| x == 11 && z >= 3 || z == 3 && x.between?(1, 22) || z == 9 && x.between?(5, 18) || z == 13 && x.between?(7, 18) ? "ground/snow-path" : "ground/snow" }
        (8..13).each { |x| (9..10).each { |z| b.ground("ground/gravel", x, z) } } # the parking
        (13..17).each { |z| b.ground("ground/gravel", 11, z) } # the drive
        b.art(SUTTAMA, SUTTAMA_LEGEND)
        b.big("suttama-main", 11, 1, 5, 2)
        [ [ 2, 1 ], [ 5, 1 ], [ 16, 1 ], [ 19, 1 ] ].each { |x, z| b.big("residence-suttama", x, z, 2, 1) }
        b.big("suttama-annex", 20, 14, 3, 2)
        SeedMap.meditation_hall(b, "suttama", floor: "ground/wood-floor")
        b.hall("dining-hall-suttama", 5, 6, rot: 0, back: "kitchen", rows: "dining-table-trestle", floor: "ground/wood-floor")
        b.hall("office-suttama", 4, 13, rot: 1, back: "office-desk", floor: "ground/wood-floor")
        b.object("phone-locker", 3, 14, rot: 1)
        b.object("tuque", 17, 14, "item" => "tuque") # left on a garden chair
        b.object("animals/crow", 13, 12, rot: 3)
        b.sign(10, 12, SIGNS["speak"])
        b.sign(12, 12, SIGNS["day"])
        b.object("bed", 5, 14) # in the office, for whoever the snow keeps
        b.npcs(NPCS["suttama"])
        b.portal(*SUTTAMA_ROAD, to: "montebello", label: "Montebello", arrive: [ MONTEBELLO_ROAD[0], MONTEBELLO_ROAD[1] + 1 ])
        b.map_data(era: "modern", region: "quebec", place: "Dhamma Suttama", spawn: [ 11, 15 ])
      end

      def montebello
        b = Builder.new
        b.fill { |x, z| x == 19 && z <= 9 || z == 9 ? "ground/lane" : "ground/snow" }
        (0..WIDTH - 1).each { |x| b.ground("ground/snow-path", x, 8) unless x == 19 } # the sidewalk, cleared
        [ [ 11, 6 ], [ 11, 7 ], [ 2, 7 ], [ 6, 6 ], [ 6, 7 ] ].each { |x, z| b.ground("ground/snow-path", x, z) }
        b.art(MONTEBELLO, MONTEBELLO_LEGEND)
        b.big("church-quebec", 11, 4, 3, 3)
        [ [ 2, 4 ], [ 6, 3 ], [ 21, 3 ] ].each { |x, z| b.big("house-quebec", x, z, 2, 2) }
        b.big("house-quebec", 4, 13, 2, 2, rot: 2) # across the road, facing it
        b.hall("auberge-quebec", 14, 12, rot: 2, floor: "ground/wood-floor") # and the inn, by the river
        b.object("bed", 13, 13)
        b.big("depanneur", 15, 6, 3, 2)
        b.big("casse-croute", 21, 7, 2, 1)
        b.object("car-small", 9, 7, rot: 1)
        b.object("animals/dog", 6, 10, rot: 1)
        b.sign(18, 1, SIGNS["suttama"])
        b.sign(12, 7, SIGNS["village"])
        b.sign(1, 10, SIGNS["montreal"])
        b.object("mailbox", 20, 1)
        b.npcs(NPCS["montebello"])
        b.portal(*MONTEBELLO_ROAD, to: "suttama", label: "Dhamma Suttama", arrive: [ SUTTAMA_ROAD[0], SUTTAMA_ROAD[1] - 1 ])
        b.map_data(era: "modern", region: "quebec", place: { "text" => "Montebello", "lang" => "fr" }, spawn: [ 13, 9 ])
      end
    end
  end
end
