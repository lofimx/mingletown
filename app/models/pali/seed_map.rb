module Pali
  # The world's own space ("Pali") and its three maps, drawn here as rows of
  # characters (each a cell; see the legends):
  #   - the Village (home, ancient): houses round a well, the potter's yard,
  #     a field, the closed gate to Sāvatthī, and the road to Jetavana;
  #   - Jetavana (ancient): the monastery grove, with its meditation pagoda;
  #   - Dhamma Sineru (modern): a meditation centre on a terraced hillside,
  #     whose pagoda has its cells laid out exactly as Jetavana's.
  # Meditating in any cell of either pagoda can open your eyes in the same
  # cell of the other, in another time (travel). Kāḷī, Nandā's goat, grazes
  # under the big tree by Māgha's field (the goat quest, Pali::Quest).
  module SeedMap
    HOME = "village".freeze
    WIDTH = 24
    HEIGHT = 18
    VILLAGE_ROAD = [ 23, 8 ].freeze # the road east, to Jetavana
    JETAVANA_ROAD = [ 0, 8 ].freeze # the road west, back to the village
    PAGODA = [ 16, 8 ].freeze # the centre of both pagodas
    GOAT = [ 18, 5 ].freeze # Kāḷī, under the big tree by the field

    MAPS = {
      "village" => { name: "Village", video_mode: "explicit", capacity: nil },
      "jetavana" => { name: "Jetavana", video_mode: "explicit", capacity: nil },
      "sineru" => { name: "Dhamma Sineru", video_mode: "explicit", capacity: nil }
    }.freeze

    SIGNS = {
      "speak" => "Speak Pali! Everyone you meet here is learning too: people and villagers alike. " \
                 "Say hello (namo), ask their name, and don't worry about mistakes.",
      "city" => "The road to Sāvatthī. The city gate is closed for now.",
      "jetavana" => "Jetavana, the grove Anāthapiṇḍika gave the Sangha. Walk softly; monks are meditating.",
      "samdong" => "The road down to Upper Samdong. (For later.)",
      "sineru" => "Dhamma Sineru. Courses are held in noble silence; the office and the kitchen are open between courses.",
      "day" => "The day at the centre: the bell at 4:00, breakfast at 6:30, lunch at 11:00, tea at 5:00. Phones are handed in at the office."
    }.freeze

    # Who lives where: [persona, x, z, rot] (rot in quarter turns; 0 faces +z).
    NPCS = {
      "village" => [ [ "potter", 14, 11, 2 ], [ "daughter", 20, 6, 0 ], [ "farmer", 16, 5, 3 ], [ "old_woman", 9, 6, 1 ],
                     [ "girl", 9, 15, 2 ], [ "boy", 6, 13, 1 ] ],
      "jetavana" => [ [ "elder_monk", 6, 13, 0 ], [ "novice", 20, 13, 3 ] ],
      "sineru" => [ [ "cook", 4, 12, 2 ], [ "driver", 9, 15, 3 ], [ "manager", 22, 2, 3 ] ] # the cook in her kitchen, the manager in his office
    }.freeze

    # Creates the space and any seed map that doesn't exist yet. Never
    # touches existing maps: this runs on every deploy (bin/rails
    # mingletown:seed). A soft-deleted seed map stays deleted.
    def self.seed!
      space = Space.find_or_create_by!(town: true) { it.assign_attributes(name: "Pali", slug: "pali", visibility: "public") }
      MAPS.each do |slug, attrs|
        space.maps.find_or_create_by!(slug: slug) { it.assign_attributes(**attrs, map_data: public_send(slug)) }
      end
      space.update!(home_map: space.maps.find_by(slug: HOME)) unless space.home_map
    end

    # Puts every seed map back as the code draws it, overwriting any edits
    # (bin/rails pali:reseed, after a layout change in development). Keeps
    # each map's id, name and settings; makes any that are missing. Returns
    # the slugs it rewrote.
    def self.reseed!
      seed!
      space = Space.find_by!(town: true)
      MAPS.keys.each { |slug| space.maps.find_by!(slug: slug).update!(map_data: public_send(slug)) }
    end

    # The 16 meditation cells round a pagoda, numbered clockwise from the
    # north-west, each open towards the pagoda: [number, x, z, rot]. The
    # same for both eras, so cell n at Jetavana is cell n at Dhamma Sineru.
    def self.cells
      cx, cz = PAGODA
      north = [ -2, -1, 1, 2 ].map { [ cx + it, cz - 3, 0 ] }
      east = [ -2, -1, 1, 2 ].map { [ cx + 3, cz + it, 3 ] }
      south = [ 2, 1, -1, -2 ].map { [ cx + it, cz + 3, 2 ] }
      west = [ 2, 1, -1, -2 ].map { [ cx - 3, cz + it, 1 ] }
      (north + east + south + west).each_with_index.map { |(x, z, rot), i| [ i + 1, x, z, rot ] }
    end

    VILLAGE = <<~ART.lines(chomp: true).freeze
      TuTTuTTTT##G##TTTuTTTuTT
      T......................T
      u..H...H........ffffff.T
      T..............*ffffff.u
      T.H.....l.......ffffff.T
      T.......p........T.....T
      u....p..W....*.........T
      T.H.................r..T
      T.......................
      u.H........===.==......T
      T..........=Kb.F=.....rT
      T..H.......=sm.p=k.....T
      T..........======..*...u
      u....C.................T
      T..H....T......T...H...T
      T.......*..............T
      T..u.........r.........T
      TTuTTTTT~~~~~~~~~uTTTTTT
    ART
    VILLAGE_LEGEND = {
      "T" => "tree", "u" => "bush", "*" => "flowers", "r" => "rock", "#" => "mud-wall", "G" => "city-gate",
      "H" => "house", "W" => "well", "p" => "water-pot", "l" => "lamp", "f" => "field", "=" => "fence",
      "K" => "potter-wheel", "k" => "kiln", "b" => "basket", "F" => "fire", "s" => "stool", "m" => "drying-rack", "C" => "ox-cart",
      "~" => "river"
    }.freeze

    JETAVANA = <<~ART.lines(chomp: true).freeze
      TTTTTTTTTTTTTTTTTTTTTTTT
      T.k...k...k............T
      T.....................kT
      T.k...k......T.........T
      T......................T
      T......................T
      T......................T
      T......................T
      .......................T
      T......................T
      T.k.........T..........T
      T......................T
      T...................k..T
      T.ka.q.................T
      T....q.....g.........w.T
      T......................T
      T.k...k...k..........k.T
      TTTTTTTTTTTTTTTTTTTTTTTT
    ART
    JETAVANA_LEGEND = {
      "T" => "tree", "k" => "kuti", "a" => "alms-bowl", "w" => "well", "q" => "robes-line", "g" => "gong"
    }.freeze

    SINERU = <<~ART.lines(chomp: true).freeze
      ppppppppppppppppppppPPPP
      p................*......
      p.......................
      ~~~~~~~~.~~~~...........
      p.......................
      p.......................
      p......................P
      p......................P
      p......................P
      p......................P
      p......................P
      p......................P
      p...........b.b........P
      p.......~~~~~~~~~~~~~.~P
      p......................P
      ~~~~~~~~~...f.f.f......P
      pj...........:.........P
      pppppppppppppppppppppppp
    ART
    SINERU_LEGEND = {
      "p" => "pine", "P" => "pine", "~" => "terrace-wall", "*" => "flowers",
      "b" => "bench", "f" => "prayer-flags", "j" => "jeep", ":" => "centre-gate"
    }.freeze

    def self.village
      b = Builder.new
      b.fill { |x, z| x == 11 && z <= 8 || z == 8 ? "ground/path" : "ground/grass" }
      (11..16).each { |x| (9..12).each { |z| b.ground("ground/earth", x, z) } } # the potter's yard
      b.art(VILLAGE, VILLAGE_LEGEND)
      b.sign(10, 1, SIGNS["city"])
      b.sign(12, 7, SIGNS["speak"]) # just north of the spawn: readable on arrival
      b.object("clay-bowl", 14, 10) # fresh from the wheel, by the potter
      b.object("animals/goat", *GOAT, rot: 1, "item" => "goat")
      (8..16).each { |x| b.ground("ground/earth", x, 16) } # the riverbank, where the potter digs her clay
      [ [ 14, 3 ], [ 14, 4 ] ].each { |x, z| b.object("animals/ox", x, z, rot: 1) } # Māgha's pair, by his field
      b.object("animals/dog", 10, 7, rot: 2)
      b.object("animals/crow", 6, 9, rot: 1)
      b.npcs("village")
      b.portal(*VILLAGE_ROAD, to: "jetavana", label: "Jetavana", arrive: [ JETAVANA_ROAD[0] + 1, JETAVANA_ROAD[1] ])
      b.map_data(era: "ancient", place: "Gāma", spawn: [ 12, 8 ])
    end

    def self.jetavana
      b = Builder.new
      b.fill { |x, z| z == 8 && x <= 12 ? "ground/path" : "ground/grass" }
      courtyard = (PAGODA[0] - 4..PAGODA[0] + 4).to_a.product((PAGODA[1] - 4..PAGODA[1] + 4).to_a)
      courtyard.each { |x, z| b.ground("ground/courtyard", x, z) }
      b.art(JETAVANA, JETAVANA_LEGEND)
      b.big("assembly-hall", 6, 11, 3, 2)
      b.hall("meditation-hall-ancient", 16, 14, rot: 2, back: "teachers-seat", rows: "mat", floor: "ground/earth") # its door faces the pagoda
      b.object("bodhi-tree", 8, 4)
      [ [ 7, 3, 0 ], [ 8, 3, 0 ], [ 9, 3, 0 ], [ 7, 5, 0 ], [ 9, 5, 0 ], [ 7, 4, 1 ], [ 9, 4, 1 ] ].each { |x, z, rot| b.object("railing", x, z, rot: rot) }
      pagoda(b, "pagoda", "cell", to: "sineru", label: "Dhamma Sineru, today")
      b.sign(2, 7, SIGNS["jetavana"])
      b.npcs("jetavana")
      b.portal(*JETAVANA_ROAD, to: "village", label: "the village", arrive: [ VILLAGE_ROAD[0] - 1, VILLAGE_ROAD[1] ])
      b.map_data(era: "ancient", place: "Jetavana", spawn: [ 2, 8 ])
    end

    def self.sineru
      b = Builder.new
      b.fill { |x, z| z == 3 || (z == 13 && x >= 8) || (z == 15 && x <= 8) ? "ground/terrace" : "ground/meadow" }
      (PAGODA[0] - 4..PAGODA[0] + 4).each { |x| (PAGODA[1] - 4..PAGODA[1] + 4).each { |z| b.ground("ground/paving", x, z) } }
      (0..WIDTH - 1).each { |x| b.ground("ground/paving", x, 16) } # the road
      b.art(SINERU, SINERU_LEGEND)
      # The two halls open onto the lane between them: the meditation hall, and the dining hall with the kitchen at its back.
      b.hall("meditation-hall", 4, 6, rot: 0, back: "teachers-seat-modern", rows: "cushion", floor: "ground/paving")
      b.hall("dining-hall", 4, 12, rot: 2, back: "kitchen", rows: "dining-table", floor: "ground/paving")
      b.object("gas-cylinders", 8, 12) # outside the kitchen wall
      # The office, by the pagoda: the manager at his desk, the phone cupboard, the day's timetable.
      b.hall("office", 21, 3, rot: 3, back: "office-desk", floor: "ground/paving")
      b.object("phone-locker", 22, 4, rot: 3)
      b.sign(20, 4, SIGNS["day"])
      b.object("vegetables", 9, 14) # off the jeep, waiting for the kitchen
      b.object("tea-table", 11, 16) # where Dawa drinks tea between trips
      b.object("animals/dog", 15, 16, rot: 3)
      b.object("animals/crow", 20, 10, rot: 2)
      b.big("residence", 3, 1, 2, 1)
      b.big("residence", 11, 1, 2, 1)
      pagoda(b, "pagoda-modern", "cell-modern", to: "jetavana", label: "Jetavana, in the time of the Buddha")
      b.sign(12, 16, SIGNS["sineru"])
      b.sign(2, 16, SIGNS["samdong"]) # beside the jeep, at the road's end
      b.npcs("sineru")
      b.map_data(era: "modern", place: "Dhamma Sineru", spawn: [ 13, 15 ])
    end

    # The pagoda (its 3×3 centre) and its ring of cells, each opening onto
    # the same cell in the other era (by meditating there).
    def self.pagoda(b, pagoda, cell, to:, label:)
      b.big(pagoda, *PAGODA, 3, 3)
      cells.each { |_n, x, z, rot| b.object(cell, x, z, rot:, "travel" => { "to" => to, "label" => label, "arrive" => { "x" => x, "z" => z } }) }
    end

    # Builds one map's map_data, cell by cell.
    class Builder
      def initialize
        @ground = {}
        @objects = []
        @portals = []
      end

      def fill = (0...HEIGHT).each { |z| (0...WIDTH).each { |x| ground(yield(x, z), x, z) } }

      def ground(model, x, z) = @ground[[ x, z ]] = { "model" => model, "x" => x, "z" => z, "rot" => 0 }

      def object(model, x, z, rot: 0, **extra)
        @objects << { "model" => model, "x" => x, "z" => z, "rot" => rot, "blocks" => Catalogue.model(model).blocks, **extra }
      end

      # One object per character; "." is nothing.
      def art(rows, legend)
        raise ArgumentError, "art must be #{WIDTH}×#{HEIGHT}" unless rows.size == HEIGHT && rows.all? { it.length == WIDTH }

        rows.each_with_index do |row, z|
          row.each_char.with_index { |c, x| object(legend.fetch(c), x, z) unless c == "." }
        end
      end

      # A building bigger than a cell: drawn from (x, z), covering w × d
      # cells (centred, or from x and z where w or d is even), the rest blocked.
      def big(model, x, z, w, d)
        x0, z0 = x - (w - 1) / 2, z - (d - 1) / 2
        x0.upto(x0 + w - 1).each { |cx| z0.upto(z0 + d - 1).each { |cz| object("block", cx, cz) unless [ cx, cz ] == [ x, z ] } }
        object(model, x, z)
      end

      # A hall walked into (Catalogue: hall), centred on (x, z), its front
      # turned rot quarter turns from +z: its edge cells blocked but for the
      # door in the middle of the front; +back+ (the teacher's seat, the
      # kitchen) in the middle of the back row facing the door, and +rows+
      # (mats, cushions, dining tables) in every other cell of the rows
      # before it but the aisle to the door. Its floor is ground: floor
      # tiles inside it, its doorway included.
      def hall(model, x, z, rot:, floor:, back: nil, rows: nil)
        w, d = Catalogue.model(model).hall
        w, d = d, w if rot.odd?
        fx, fz = [ [ 0, 1 ], [ 1, 0 ], [ 0, -1 ], [ -1, 0 ] ][rot] # towards the front
        hw, hd = w / 2, d / 2
        door = [ x + fx * hw, z + fz * hd ]
        (x - hw..x + hw).each do |cx|
          (z - hd..z + hd).each do |cz|
            edge = [ x - hw, x + hw ].include?(cx) || [ z - hd, z + hd ].include?(cz)
            ground(floor, cx, cz) if !edge || [ cx, cz ] == door
            object("block", cx, cz) if edge && [ cx, cz ] != door
          end
        end
        object(model, x, z, rot:)
        back_cell = [ x - fx * (hw - 1), z - fz * (hd - 1) ]
        object(back, *back_cell, rot:) if back
        return unless rows

        (x - hw + 1..x + hw - 1).each do |cx|
          (z - hd + 1..z + hd - 1).each do |cz|
            # the aisle: the line from the seat to the door
            aisle = fx.zero? ? cx == x : cz == z
            behind = (cx - back_cell[0]) * fx + (cz - back_cell[1]) * fz <= 0
            object(rows, cx, cz, rot:) unless aisle || behind
          end
        end
      end

      def npcs(map) = NPCS.fetch(map).each { |id, x, z, rot| object("npc", x, z, rot:, "npc" => id) }

      def sign(x, z, text) = object("sign", x, z, "sign" => { "text" => text, "dynamic" => false })

      def portal(x, z, to:, label:, arrive:)
        @portals << { "x" => x, "z" => z, "to" => to, "label" => label, "arrive" => { "x" => arrive[0], "z" => arrive[1] } }
      end

      def map_data(era:, place:, spawn:)
        { "version" => 1, "era" => era, "place" => { "text" => place, "lang" => "pi" }, "width" => WIDTH, "height" => HEIGHT,
          "spawn" => { "x" => spawn[0], "z" => spawn[1] }, "ground" => @ground.values, "objects" => @objects, "portals" => @portals }
      end
    end
  end
end
