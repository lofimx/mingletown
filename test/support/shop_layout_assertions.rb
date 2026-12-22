# A shop is a shopkeeper behind a counter (Steven, 2026-12-21): nobody can
# walk round to the shopkeeper's cells, and the one cell straight in front of
# the counter reaches across it (Framework::Reach's reach for shops).
module ShopLayoutAssertions
  def assert_behind_counter(map_data, keeper:, front:)
    blocked = map_data["objects"].select { it["blocks"] }.to_set { [ it["x"], it["z"] ] }
    floor = map_data["ground"].to_set { [ it["x"], it["z"] ] }
    free = ->(cell) { floor.include?(cell) && !blocked.include?(cell) }
    x, z = keeper
    assert blocked.include?(keeper), "the shopkeeper stands in the way"
    [ [ x + 1, z ], [ x - 1, z ], [ x, z + 1 ], [ x, z - 1 ] ].each { assert_not free.(it), "#{it} beside the shopkeeper is closed off" }
    assert free.(front), "you can stand at #{front}"
    assert Framework::Reach.within?({ "x" => front[0], "z" => front[1] }, x, z, kind: "shop")
    reachable = floor.select { free.(it) && Framework::Reach.within?({ "x" => it[0], "z" => it[1] }, x, z, kind: "shop") }
    assert_equal [ front ], reachable, "only from in front of the counter"
  end
end
