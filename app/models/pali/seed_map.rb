module Pali
  # The world's own space ("Pali") and its maps: India's three, drawn here as rows of
  # characters (each a cell; see the legends):
  #   - the Village (home, ancient): houses round a well, the potter's yard,
  #     a field, the closed gate to Sāvatthī, and the road to Jetavana;
  #   - Jetavana (ancient): the monastery grove, with its meditation pagoda;
  #   - Dhamma Sineru (modern): a meditation centre on a terraced hillside,
  #     whose pagoda has its cells laid out exactly as Jetavana's.
  # Meditating in any cell of either pagoda can open your eyes in the same
  # cell of the other, in another time (travel). The other countries' maps are
  # in seed_map/: each has a centre (CENTRES) and its village, and meditating
  # on a cushion in any centre's hall opens your eyes in another's (journeys). Kāḷī, Nandā's goat, grazes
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
      "sineru" => { name: "Dhamma Sineru", video_mode: "explicit", capacity: nil },
      **Quebec::MAPS, **France::MAPS, **Japan::MAPS, **Gallia::MAPS, **Capharnaum::MAPS, **Sewers::MAPS, **Chateau::MAPS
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
        space.maps.find_or_create_by!(slug: slug) { it.assign_attributes(**attrs, map_data: draw(slug)) }
      end
      space.update!(home_map: space.maps.find_by(slug: HOME)) unless space.home_map
    end

    # Puts every seed map back as the code draws it, overwriting any edits
    # (bin/rails pali:reseed, after a layout change). Keeps each map's id and
    # settings; makes any that are missing. Returns the slugs it rewrote.
    def self.reseed!
      seed!
      space = Space.find_by!(town: true)
      MAPS.keys.each { |slug| space.maps.find_by!(slug: slug).update!(name: MAPS.dig(slug, :name), map_data: draw(slug)) }
    end

    # The map +slug+'s map_data.
    def self.draw(slug) = [ self, Quebec, France, Japan, Gallia, Capharnaum, Sewers, Chateau ].find { it.respond_to?(slug.underscore) }.public_send(slug.underscore)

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
      b.object("sleeping-mat", 4, 6) # by the old woman's house, in the shade (Pali::Dreams)
      b.npcs(NPCS["village"])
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
      b.object("sleeping-mat", 3, 14)
      b.npcs(NPCS["jetavana"])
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
      meditation_hall(b, "sineru", floor: "ground/paving")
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
      b.object("bed", 20, 2) # in the office, for whoever arrives late
      b.npcs(NPCS["sineru"])
      b.map_data(era: "modern", place: "Dhamma Sineru", spawn: [ 13, 15 ])
    end

    # Each region's meditation centre: its map, and its meditation hall
    # ([model, x, z, rot]), whose cushions open onto the other centres'.
    CENTRES = {
      "sineru" => { name: "Dhamma Sineru", region: "india", hall: [ "meditation-hall", 4, 6, 0 ] },
      "suttama" => { name: "Dhamma Suttama", region: "quebec", hall: [ "meditation-hall-suttama", 17, 6, 0 ] },
      "mahi" => { name: "Dhamma Mahi", region: "france", hall: [ "meditation-hall-mahi", 18, 12, 0 ] },
      "adicca" => { name: "Dhamma Adicca", region: "japan", hall: [ "meditation-hall-adicca", 12, 6, 0 ] }
    }.freeze

    # The cushion a traveller arrives on at +centre+: [x, z].
    def self.arrival(centre) = Hall.of(*CENTRES.fetch(centre)[:hall]).arrival

    # Every other centre, as ways to travel by meditating at +centre+.
    def self.journeys(centre)
      CENTRES.except(centre).map do |slug, c|
        x, z = arrival(slug)
        { "to" => slug, "label" => "#{c[:name]}, #{Region.fetch(c[:region]).name}", "flag" => c[:region], "arrive" => { "x" => x, "z" => z } }
      end
    end

    # A centre's meditation hall, its cushions opening onto the other centres'.
    def self.meditation_hall(b, centre, floor:)
      model, x, z, rot = CENTRES.fetch(centre)[:hall]
      b.hall(model, x, z, rot:, back: "teachers-seat-modern", rows: "cushion", floor:, journeys: journeys(centre))
    end

    # The pagoda (its 3×3 centre) and its ring of cells, each opening onto
    # the same cell in the other era (by meditating there).
    def self.pagoda(b, pagoda, cell, to:, label:)
      b.big(pagoda, *PAGODA, 3, 3)
      cells.each { |_n, x, z, rot| b.object(cell, x, z, rot:, "travel" => [ { "to" => to, "label" => label, "flag" => nil, "arrive" => { "x" => x, "z" => z } } ]) }
    end
  end
end
