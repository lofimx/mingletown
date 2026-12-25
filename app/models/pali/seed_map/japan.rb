module Pali
  module SeedMap
    # The hills of Chiba, in early winter:
    #   - Dhamma Adicca (adicca): an old ball field hemmed in by cedars, laid
    #     out about its axis: the dining hall by the entrance, a lawn, the
    #     meditation hall, and the cells along the north; the men's side
    #     west and the women's east, each with a dormitory and a round
    #     garden;
    #   - Mutsuzawa (mutsuzawa): farmhouses and dry paddies along a lane, the
    #     konbini at the junction, a Jizō, and a shrine gate under the
    #     cedars.
    module Japan
      ADICCA_ROAD = [ 12, 17 ].freeze # the entrance, down to the village
      MUTSUZAWA_ROAD = [ 12, 0 ].freeze # the lane north, up to the centre

      MAPS = {
        "adicca" => { name: "Dhamma Adicca", video_mode: "explicit", capacity: nil },
        "mutsuzawa" => { name: "Mutsuzawa", video_mode: "explicit", capacity: nil }
      }.freeze

      SIGNS = {
        "speak" => "Speak Japanese (or Pali)! Everyone here is learning something too. Say hello (konnichiwa), " \
                   "tell people your name, and don't worry about mistakes. The menu can write Japanese in rōmaji.",
        "day" => "The day at the centre: the bell at 4:00, breakfast (chōshoku) at 6:30, lunch (chūshoku) at 11:00, tea at 5:00. " \
                 "Outdoor shoes stay on the shelf by each door.",
        "village" => "Mutsuzawa. Speak Japanese (or Pali)! The centre is up the lane to the north. There's a futon at the guest house, by the lane.",
        "mobara" => "The bus to Mobara station, for Tokyo. (For later.)"
      }.freeze

      NPCS = {
        "adicca" => [ [ "jp_manager", 18, 15, 3 ], [ "jp_cook", 19, 12, 0 ], [ "jp_driver", 14, 13, 3 ] ],
        "mutsuzawa" => [ [ "jp_clerk", 15, 8, 0 ], [ "jp_farmer", 9, 12, 0 ] ]
      }.freeze

      ADICCA = <<~ART.lines(chomp: true).freeze
        CCCCCCCCCCCCCCCCCCCCCCCC
        CC....C...........C....C
        C......................C
        C......................C
        C......f.........f.....C
        C......f.........f.....C
        CC.....f.........f....CC
        C......................C
        C......................C
        C......................C
        C.......f..............C
        C.......f..............C
        C.......f..............C
        CC.....................C
        C.......f..............C
        C.......f...........g..C
        C.......c.............cC
        CCCCCCCCCCCC.CCCCCCCCCCC
      ART
      ADICCA_LEGEND = { "C" => "cedar", "f" => "slat-fence", "c" => "camellia", "g" => "getabako" }.freeze

      MUTSUZAWA = <<~ART.lines(chomp: true).freeze
        CCbbbCCCCCCC.CCCCCCCCCCC
        Cb..................CCCC
        b...................CCCC
        C....................CCC
        C...................CCCC
        C...................CtCC
        C...................C.CC
        C....p............v.....
        ..S.......j.............
        ........................
        ......................c.
        C......................C
        C.p....................C
        C.....................bb
        C.....................bb
        C.....................bb
        C..c..p................C
        CCCCCbbCCCCCCCCCbbCCCCCC
      ART
      MUTSUZAWA_LEGEND = {
        "C" => "cedar", "b" => "bamboo", "p" => "persimmon", "c" => "camellia", "j" => "jizo", "S" => "bus-stop", "v" => "vending-machine", "t" => "stone-steps"
      }.freeze

      module_function

      def adicca
        b = Builder.new
        b.fill { |x, z| x == 12 && z >= 9 || z == 9 && x.between?(8, 16) || x == 8 && z.between?(2, 9) || x == 16 && z.between?(2, 9) || z == 2 && x.between?(7, 17) || z >= 15 && z <= 16 && x.between?(12, 21) ? "ground/gravel-jp" : "ground/lawn-jp" }
        b.art(ADICCA, ADICCA_LEGEND)
        (7..17).each { |x| b.object("cell-jp", x, 1) }
        SeedMap.meditation_hall(b, "adicca", floor: "ground/wood-floor")
        b.hall("dining-hall-adicca", 19, 12, rot: 0, back: "kitchen", rows: "dining-table", floor: "ground/wood-floor")
        [ [ 4, 3 ], [ 20, 3 ] ].each { |x, z| b.big("dormitory", x, z, 3, 1) }
        [ [ 4, 7 ], [ 20, 6 ] ].each { |x, z| b.big("round-garden", x, z, 3, 3) }
        [ [ 2, 10 ], [ 4, 10 ], [ 19, 9 ], [ 21, 9 ] ].each { |x, z| b.object("servers-cottage", x, z) }
        b.object("car-small", 14, 12, rot: 1)
        b.sign(11, 15, SIGNS["speak"])
        b.sign(13, 12, SIGNS["day"])
        b.hall("guest-house-jp", 4, 14, rot: 1, floor: "ground/wood-floor")
        b.object("futon", 3, 15)
        b.npcs(NPCS["adicca"])
        b.portal(*ADICCA_ROAD, to: "mutsuzawa", label: "Mutsuzawa", arrive: [ MUTSUZAWA_ROAD[0], MUTSUZAWA_ROAD[1] + 1 ])
        b.map_data(era: "modern", region: "japan", place: "Dhamma Adicca", spawn: [ 12, 15 ])
      end

      def mutsuzawa
        b = Builder.new
        b.fill do |x, z|
          if z == 9 || x == 12 && z < 9 then "ground/lane-jp"
          elsif x.between?(7, 20) && z.between?(11, 15) || x.between?(14, 18) && z.between?(1, 4) then "ground/paddy"
          else "ground/lawn-jp"
          end
        end
        (13..18).each { |x| b.ground("ground/gravel-jp", x, 8) } # the konbini's forecourt
        b.art(MUTSUZAWA, MUTSUZAWA_LEGEND)
        b.big("konbini", 15, 6, 3, 2)
        b.big("house-jp", 2, 4, 2, 2)
        b.hall("guest-house-jp", 8, 4, rot: 0, floor: "ground/wood-floor")
        b.object("futon", 7, 3)
        b.big("house-jp", 5, 14, 2, 2, rot: 2)
        b.object("torii", 21, 6)
        b.object("kei-truck", 10, 7, rot: 1)
        b.object("animals/crow", 17, 12, rot: 2)
        b.sign(13, 10, SIGNS["village"])
        b.sign(1, 10, SIGNS["mobara"])
        b.npcs(NPCS["mutsuzawa"])
        b.portal(*MUTSUZAWA_ROAD, to: "adicca", label: "Dhamma Adicca", arrive: [ ADICCA_ROAD[0], ADICCA_ROAD[1] - 1 ])
        b.map_data(era: "modern", region: "japan", place: { "text" => "睦沢", "lang" => "ja", "reading" => "むつざわ" }, spawn: [ 12, 7 ])
      end
    end
  end
end
