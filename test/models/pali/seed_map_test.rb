require "test_helper"

class Pali::SeedMapTest < ActiveSupport::TestCase
  MAPS = Pali::SeedMap::MAPS.keys.to_h { [ it, Pali::SeedMap.draw(it) ] }.freeze
  SIZES = MAPS.transform_values { it.slice("width", "height") }.freeze

  def blocked(data) = data["objects"].select { it["blocks"] }.map { [ it["x"], it["z"] ] }.to_set

  # Every cell you can walk to from the spawn (4-way, as a body must pass), once every spell is known, every guardian beaten, every tune rung and every bar lifted; or be sent to, by a trampoline.
  def reachable(data)
    open = data["ground"].map { [ it["x"], it["z"] ] }.to_set - blocked(data.merge("objects" => data["objects"].reject { it["spell"] || it["guard"] || it["tune"] || it["bar"] }))
    hops = data["objects"].select { it["hop"] }.map { [ it.values_at("x", "z"), it["hop"].values_at("x", "z") ] }
    seen = Set[data["spawn"].values_at("x", "z")]
    queue = seen.to_a
    while (x, z = queue.shift)
      [ [ 1, 0 ], [ -1, 0 ], [ 0, 1 ], [ 0, -1 ] ].each do |dx, dz|
        cell = [ x + dx, z + dz ]
        queue << cell if open.include?(cell) && seen.add?(cell)
        hops.each { |from, to| queue << to if from == cell && seen.add?(to) }
      end
    end
    seen
  end

  def next_to?(cells, x, z) = [ [ 0, 1 ], [ 0, -1 ], [ 1, 0 ], [ -1, 0 ] ].any? { |dx, dz| cells.include?([ x + dx, z + dz ]) }

  MAPS.each do |slug, data|
    test "#{slug}: passes the map validator unchanged" do
      result = Pali::MapValidator.call(data, destinations: SIZES)
      assert result.ok?, result.errors.inspect
      assert_equal data["objects"].size, result.map_data["objects"].size
      assert_equal data.slice("era", "place"), result.map_data.slice("era", "place")
    end

    test "#{slug}: every portal, sign and person can be walked to from the spawn" do
      cells = reachable(data)
      data["portals"].each { assert_includes cells, it.values_at("x", "z"), "portal to #{it['to']}" }
      data["objects"].select { %w[ sign npc ].include?(it["model"]) }.each do
        assert next_to?(cells, it["x"], it["z"]), "#{it['npc'] || 'sign'} at #{it['x']}, #{it['z']}"
      end
    end

    test "#{slug}: every hall can be walked into, its seat and its sitting places reached, and nothing to sit on lies outside a hall" do
      cells = reachable(data)
      objects = data["objects"]
      halls = objects.select { Pali::Catalogue.model(it["model"]).hall? }
      inside = halls.flat_map { |h| (h["x"] - 2..h["x"] + 2).to_a.product((h["z"] - 2..h["z"] + 2).to_a) }.to_set
      halls.each { assert next_to?(cells, it["x"], it["z"]) || cells.include?(it.values_at("x", "z")), "the middle of #{it['model']}" } # (someone may stand there)
      sitting = data["objects"].select { %w[ mat cushion teachers-seat teachers-seat-modern ].include?(it["model"]) }
      assert_equal objects.any? { it["model"].start_with?("meditation-hall") }, sitting.any?
      sitting.each do |o|
        assert_includes inside, o.values_at("x", "z"), "#{o['model']} at #{o['x']}, #{o['z']} is outside a hall"
        assert next_to?(cells, o["x"], o["z"]) || cells.include?(o.values_at("x", "z")), "#{o['model']} at #{o['x']}, #{o['z']}"
      end
    end

    test "#{slug}: its people live there, in its era" do
      people = data["objects"].select { it["model"] == "npc" }.map { it["npc"] }
      assert_equal Pali::Persona.all.select { it.map == slug }.map(&:id).sort, people.sort
    end

    test "#{slug}: portals and travel arrive somewhere free and reachable on their map" do
      ways = data["portals"] + data["objects"].flat_map { Pali::Travel.ways(it) + (it["glide"] || []) }
      assert_not_empty ways
      ways.each do |way|
        target = MAPS.fetch(way["to"])
        assert_includes reachable(target), way["arrive"].values_at("x", "z"), "#{slug} → #{way['to']}"
      end
    end
  end

  test "the eras" do
    assert_equal %w[ village jetavana ], MAPS.select { |_, data| data["era"] == "ancient" }.keys
  end

  test "each country has its centre and village, by road; other countries only by meditating" do
    regions = MAPS.group_by { |_, data| data["region"] }.transform_values { |maps| maps.map(&:first) }
    assert_equal({ "india" => %w[ village jetavana sineru ], "quebec" => %w[ suttama montebello ], "france" => %w[ mahi champignelles ], "japan" => %w[ adicca mutsuzawa ],
                   "gallia" => %w[ lapin-perdu lapin-perdu-place route toulapin foret quatre-vents oreillac chanterelle pont portes bazar ruelles cirque cathedrale montagne grottes antre escaliers temple egouts-lapin-perdu egouts-chanterelle chateau chateau-bottes chateau-toilettes chateau-cuisine chateau-chambre chateau-livres chateau-potions chateau-grotte chateau-jardin ] }, regions)
    MAPS.each_value { |data| data["portals"].each { assert_equal data["region"], MAPS.fetch(it["to"])["region"] } }
  end

  test "every cushion of a centre's hall opens onto the three other countries, by their flags, on a cushion near the door" do
    Pali::SeedMap::CENTRES.each do |slug, centre|
      cushions = MAPS[slug]["objects"].select { it["model"] == "cushion" }
      assert_operator cushions.size, :>=, 6, slug
      flags = Pali::Region.waking.map(&:key) - [ centre[:region] ]
      cushions.each { assert_equal flags, it["travel"].map { |way| way["flag"] } }
      arrival = Pali::SeedMap.arrival(slug)
      assert_includes cushions.map { it.values_at("x", "z") }, arrival
      MAPS.values.flat_map { it["objects"] }.flat_map { Pali::Travel.ways(it) }.select { it["to"] == slug && it["flag"] }
          .each { assert_equal arrival, it["arrive"].values_at("x", "z") }
    end
  end

  test "every village and centre has a bed you can walk up to and lie down in; so does every village of the dream realm" do
    MAPS.select { |_, data| data["era"] != "dream" || data["refuge"] == true }.each do |slug, data|
      beds = data["objects"].select { Pali::Catalogue.model(it["model"]).use == "sleep" }
      assert_not_empty beds, "no bed on #{slug}"
      beds.each { assert_includes reachable(data), it.values_at("x", "z"), "the bed on #{slug}" }
    end
  end

  test "the sister villages' beds lead to each other's bedside" do
    twins = MAPS.flat_map { |slug, data| data["objects"].filter_map { [ slug, it["twin"]["to"] ] if it["twin"] } }
    assert_equal [ %w[ champignelles chanterelle ], %w[ chanterelle champignelles ] ], twins.sort
    MAPS.each_value { |data| data["objects"].filter_map { it["twin"] }.each { assert_includes reachable(MAPS.fetch(it["to"])), it["arrive"].values_at("x", "z") } }
  end

  test "the underground train goes from each station to the other's platform, next to its train" do
    trains = MAPS.flat_map { |slug, data| data["objects"].filter_map { [ slug, it ] if it["ride"] } }
    assert_equal [ %w[ egouts-chanterelle egouts-lapin-perdu ], %w[ egouts-lapin-perdu egouts-chanterelle ] ], trains.map { |slug, o| [ slug, o["ride"]["to"] ] }.sort
    trains.each do |slug, train|
      assert next_to?(reachable(MAPS[slug]), train["x"], train["z"]), slug
      assert_includes reachable(MAPS[train["ride"]["to"]]), train["ride"]["arrive"].values_at("x", "z")
    end
  end

  test "every manhole has bright tiles all round it, off the main road, and you can walk all round it" do
    Pali::SeedMap::Sewers::MANHOLES.each do |slug, (x, z)|
      ring = [ -1, 0, 1 ].product([ -1, 0, 1 ]).map { |dx, dz| [ x + dx, z + dz ] }
      tiles = MAPS[slug]["ground"].select { it["model"] == "ground/manhole-ring" }.map { it.values_at("x", "z") }
      assert_equal ring.sort, tiles.sort
      ring.each { assert_includes reachable(MAPS[slug]), it }
      assert_equal "egouts-#{slug}", MAPS[slug]["portals"].find { it.values_at("x", "z") == [ x, z ] }["to"]
    end
  end

  test "a wild map past the city sends you to the graveyard to wake, on a cell you can walk from" do
    wild = MAPS.select { |_, data| data["refuge"] == "cathedrale" }.keys
    assert_equal %w[ montagne grottes antre escaliers temple ], wild.reject { it.start_with?("chateau") }
    assert_equal Pali::Castle::INSIDE.to_set + [ Pali::Castle::GROUNDS ], wild.select { it.start_with?("chateau") }.to_set
    assert_includes reachable(MAPS["cathedrale"]), MAPS["cathedrale"]["wake"].values_at("x", "z")
  end

  test "the road goes past the witch's castle: nobody has to go in to reach the mountain" do
    data = MAPS["chateau"]
    closed = data.merge("objects" => data["objects"].map { it.except("bar") })
    cells = reachable(closed)
    data["portals"].reject { it["to"].start_with?("chateau-") }.tap { |ways| assert_equal %w[ cathedrale montagne ], ways.map { it["to"] } }
                   .each { assert_includes cells, it.values_at("x", "z") }
    assert_not_includes cells, [ 12, 4 ], "the door's behind the drawbridge"
    data["objects"].select { it["pulls"] }.tap { assert_equal 2, it.size, "a lever on each side" }
  end

  test "each room of the castle has a door or stairs, a zipline to the others on its floor, and a cushion; the slide goes to all of those below" do
    Pali::SeedMap::Chateau::FLOORS.each do |floor|
      floor.each do |slug|
        zip = MAPS[slug]["objects"].find { it["model"] == "zipline" }
        assert_equal floor - [ slug ], zip["glide"].map { it["to"] }, slug
        assert_equal floor - [ slug ], MAPS[slug]["portals"].map { it["to"] } & floor, slug
        cushion = MAPS[slug]["objects"].find { it["model"] == "cushion-green" }.values_at("x", "z")
        MAPS.values.flat_map { it["objects"] }.flat_map { it["glide"] || [] }.select { it["to"] == slug }.each { assert_equal cushion, it["arrive"].values_at("x", "z"), slug }
      end
    end
    assert_equal Pali::SeedMap::Chateau::FLOORS.first, MAPS["chateau-chambre"]["objects"].find { it["model"] == "slide" }["glide"].map { it["to"] }
    assert_equal "chateau-livres", MAPS["chateau-bottes"]["portals"].find { Pali::SeedMap::Chateau::STAIRS == it.values_at("x", "z") }["to"]
  end

  test "two ways up the mountain: guards all along one, and not a monster on the other" do
    guards = ->(slug) { MAPS[slug]["objects"].count { it["guard"] } }
    assert_equal [ 3, 0 ], %w[ grottes escaliers ].map(&guards)
    assert_empty %w[ escaliers temple ].flat_map { |slug| MAPS[slug]["objects"].select { it["monster"] } }
  end

  test "no monster can come near the main road" do
    MAPS.each_value do |data|
      road = data["ground"].select { it["model"] == "ground/dream-path" }
      next if road.empty? # the mountain, where the signs say so
      data["objects"].select { it["monster"] }.each do |home|
        nearest = road.map { Math.hypot(it["x"] - home["x"], it["z"] - home["z"]) }.min
        assert_operator nearest, :>, Pali::Monster.fetch(home["monster"]).sight, home["monster"]
      end
    end
  end

  test "you arrive on the left of the door as you come in" do
    hall = Pali::SeedMap::Hall.of("meditation-hall", 4, 6, 0) # its door to the south
    assert_equal [ [ 4, 8 ], [ 4, 5 ], [ 3, 7 ] ], [ hall.door, hall.back, hall.arrival ]
    turned = Pali::SeedMap::Hall.of("meditation-hall", 6, 6, 1) # its door to the east
    assert_equal [ [ 8, 6 ], [ 7, 7 ] ], [ turned.door, turned.arrival ]
  end

  test "the pagodas' cells match, and meditating in each opens your eyes in the same cell in the other era" do
    cells = ->(data) { data["objects"].select { it["model"].start_with?("cell") } }
    assert_equal 16, cells.(MAPS["jetavana"]).size
    assert_equal cells.(MAPS["jetavana"]).map { it.values_at("x", "z", "rot") }.sort, cells.(MAPS["sineru"]).map { it.values_at("x", "z", "rot") }.sort

    { "jetavana" => "sineru", "sineru" => "jetavana" }.each do |from, to|
      assert_empty MAPS[from]["portals"].select { it["to"] == to }, "no portal across eras"
      cells.(MAPS[from]).each do |cell|
        way = cell["travel"].sole
        assert_equal to, way["to"]
        assert_equal cell.slice("x", "z"), way["arrive"]
      end
    end
  end

  test "Kāḷī grazes in the village, by the field, and can be led" do
    goat = MAPS["village"]["objects"].find { it["model"] == "animals/goat" }
    assert_equal [ Pali::SeedMap::GOAT, "goat" ], [ goat.values_at("x", "z"), goat["item"] ]
    assert next_to?(reachable(MAPS["village"]), *Pali::SeedMap::GOAT)
    usable = Pali::Usables.describe(goat)
    assert_equal({ "kind" => "take", "name" => "Kāḷī the goat", "verb" => "lead", "item" => "goat", "follows" => true }, usable)
  end

  test "every cell's open side faces the pagoda" do
    cx, cz = Pali::SeedMap::PAGODA
    Pali::SeedMap.cells.each do |n, x, z, rot|
      open = [ [ 0, 1 ], [ 1, 0 ], [ 0, -1 ], [ -1, 0 ] ][rot]
      assert_operator (x + open[0] - cx).abs + (z + open[1] - cz).abs, :<, (x - cx).abs + (z - cz).abs, "cell #{n}"
    end
  end

  test "seed! creates the space and its maps once, and never touches edited maps" do
    Pali::SeedMap.seed!
    space = Pali::Space.town
    assert_equal "pali", space.slug
    assert_equal "village", space.home_map.slug
    assert_equal MAPS.keys.sort, space.maps.pluck(:slug).sort

    village = space.maps.find_by!(slug: "village")
    village.update!(name: "Our village")
    assert_no_difference -> { Pali::Map.count } do
      Pali::SeedMap.seed!
    end
    assert_equal "Our village", village.reload.name
  end

  test "reseed puts edited seed maps back as drawn, keeping each map, and makes missing ones" do
    Pali::SeedMap.seed!
    space = Pali::Space.find_by!(town: true)
    village = space.maps.find_by!(slug: "village")
    village.update!(map_data: village.map_data.merge("objects" => []))
    space.maps.find_by!(slug: "jetavana").destroy!

    assert_equal MAPS.keys, Pali::SeedMap.reseed!
    assert_equal Pali::SeedMap.village, village.reload.map_data
    assert_equal Pali::SeedMap.jetavana, space.maps.find_by!(slug: "jetavana").map_data
  end

  test "whoever is up on something is offered a way down again" do
    raised = Pali::SeedMap::MAPS.keys.filter_map do |slug|
      data = Pali::SeedMap.draw(slug)
      heights = data["ground"].to_h { [ it.values_at("x", "z"), it["level"].to_i ] }
      [ slug, data, heights ] if heights.values.any?(&:positive?)
    end
    assert_equal %w[ chateau-cuisine chateau-grotte ], raised.map(&:first).sort
    raised.each do |slug, data, heights|
      down = data["objects"].select { it["hop"] && heights.fetch(it["hop"].values_at("x", "z")).zero? }
      assert down.any? { Pali::Usables.describe(it)["high"] }, "#{slug}: the browser offers what's high up only if it's told so"
    end
  end
end
