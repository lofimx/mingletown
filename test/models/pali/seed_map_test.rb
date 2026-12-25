require "test_helper"

class Pali::SeedMapTest < ActiveSupport::TestCase
  MAPS = Pali::SeedMap::MAPS.keys.to_h { [ it, Pali::SeedMap.public_send(it) ] }.freeze
  SIZES = MAPS.transform_values { it.slice("width", "height") }.freeze

  def blocked(data) = data["objects"].select { it["blocks"] }.map { [ it["x"], it["z"] ] }.to_set

  # Every cell you can walk to from the spawn (4-way, as a body must pass).
  def reachable(data)
    open = data["ground"].map { [ it["x"], it["z"] ] }.to_set - blocked(data)
    seen = Set[data["spawn"].values_at("x", "z")]
    queue = seen.to_a
    while (x, z = queue.shift)
      [ [ 1, 0 ], [ -1, 0 ], [ 0, 1 ], [ 0, -1 ] ].each do |dx, dz|
        cell = [ x + dx, z + dz ]
        queue << cell if open.include?(cell) && seen.add?(cell)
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
      halls = data["objects"].select { Pali::Catalogue.model(it["model"]).hall? }
      inside = halls.flat_map { |h| (h["x"] - 2..h["x"] + 2).to_a.product((h["z"] - 2..h["z"] + 2).to_a) }.to_set
      halls.each { assert next_to?(cells, it["x"], it["z"]) || cells.include?(it.values_at("x", "z")), "the middle of #{it['model']}" } # (someone may stand there)
      sitting = data["objects"].select { %w[ mat cushion teachers-seat teachers-seat-modern ].include?(it["model"]) }
      assert_equal halls.any?, sitting.any?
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
      ways = data["portals"] + data["objects"].filter_map { it["travel"] }
      assert_not_empty ways
      ways.each do |way|
        target = MAPS.fetch(way["to"])
        assert_includes reachable(target), way["arrive"].values_at("x", "z"), "#{slug} → #{way['to']}"
      end
    end
  end

  test "the eras" do
    assert_equal({ "village" => "ancient", "jetavana" => "ancient", "sineru" => "modern" }, MAPS.transform_values { it["era"] })
  end

  test "the pagodas' cells match, and meditating in each opens your eyes in the same cell in the other era" do
    cells = ->(data) { data["objects"].select { it["model"].start_with?("cell") } }
    assert_equal 16, cells.(MAPS["jetavana"]).size
    assert_equal cells.(MAPS["jetavana"]).map { it.values_at("x", "z", "rot") }.sort, cells.(MAPS["sineru"]).map { it.values_at("x", "z", "rot") }.sort

    { "jetavana" => "sineru", "sineru" => "jetavana" }.each do |from, to|
      assert_empty MAPS[from]["portals"].select { it["to"] == to }, "no portal across eras"
      cells.(MAPS[from]).each do |cell|
        assert_equal to, cell.dig("travel", "to")
        assert_equal cell.slice("x", "z"), cell.dig("travel", "arrive")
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
    assert_equal %w[ jetavana sineru village ], space.maps.pluck(:slug).sort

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

    assert_equal %w[ village jetavana sineru ], Pali::SeedMap.reseed!
    assert_equal Pali::SeedMap.village, village.reload.map_data
    assert_equal Pali::SeedMap.jetavana, space.maps.find_by!(slug: "jetavana").map_data
  end
end
