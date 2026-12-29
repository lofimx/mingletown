require "test_helper"

class Pali::QuestCheckTest < ActiveSupport::TestCase
  MAPS_OF_CASTLE = -> { Pali::SeedMap::MAPS.keys.grep(/\Achateau/).to_h { [ it, Pali::SeedMap.draw(it) ] }.each_value { |data| data["portals"].select! { it["to"].start_with?("chateau") } } }

  def maps = Pali::SeedMap::MAPS.keys.to_h { [ it, Pali::SeedMap.draw(it) ] }

  def problems(maps) = Pali::QuestCheck.problems(maps:, home: Pali::SeedMap::HOME)

  def move(maps, slug, &) = maps[slug]["objects"].each(&)

  test "every quest can be finished in the world as seeded" do
    assert_empty problems(maps)
  end

  test "every map is reachable from home: by road, by meditating, and by dreaming" do
    assert_equal Pali::SeedMap::MAPS.keys.sort, Pali::QuestCheck.explore(maps, "village").keys.sort
  end

  test "Gallia can be finished by falling asleep alone, without the sister villages' beds" do
    dream = maps.select { |_, data| data["era"] == "dream" }.each_value { |data| data["objects"].each { it.delete("twin") } }
    quests = Pali::Quest.all.select { it.era.dream? }
    assert_equal 46, quests.size
    assert_empty Pali::QuestCheck.problems(maps: dream, home: Pali::Dreams::START, quests:)
  end

  test "a gate stays shut without its key, and what waits for a spell stays in the way" do
    keyless = Pali::QuestCheck.reachable(maps.select { |_, data| data["era"] == "dream" }, "lapin-perdu")
    assert_equal %w[ lapin-perdu egouts-lapin-perdu ], keyless.keys
    through = Pali::QuestCheck.reachable(maps, "lapin-perdu", Set["cle-barriere", "panier"])
    assert_not through["foret"].include?([ 18, 4 ]), "the dragon's clearing is behind shadows"
    assert Pali::QuestCheck.reachable(maps, "lapin-perdu", Set["cle-barriere", "panier", "lumiere"])["foret"].include?([ 18, 4 ])
  end

  test "the castle's drawbridge and its secret are ways in, and its table and its ruby are only a hop away" do
    dream = ->(slug = nil, field = nil) { MAPS_OF_CASTLE.call.tap { |maps| maps[slug]["objects"].each { it.delete(field) } if slug } }
    ledge, table = [ 15, 6 ], [ 13, 8 ]
    whole = Pali::QuestCheck.explore(dream.call, "chateau")
    assert_includes whole["chateau-grotte"], ledge
    assert_includes whole["chateau-cuisine"], table
    assert_empty Pali::QuestCheck.explore(dream.call("chateau", "pulls"), "chateau")["chateau-bottes"], "no lever for the drawbridge"
    assert_not_includes Pali::QuestCheck.explore(dream.call("chateau-grotte", "hop"), "chateau")["chateau-grotte"], ledge, "no way up to the ruby"
  end

  test "a gate is guarded until its monster can be got to, and a door with a tune until its bells can" do
    dream = maps.select { |_, data| data["era"] == "dream" }
    assert Pali::QuestCheck.explore(dream, "lapin-perdu")["grottes"].include?([ 23, 9 ])
    lone = Pali::QuestCheck.reachable(dream, "grottes", Set["lanterne"])["grottes"]
    assert_not lone.include?([ 8, 9 ]), "no further than the first gate without a fight"

    dream["escaliers"]["objects"].reject! { it["note"] == "lune" }
    assert_includes Pali::QuestCheck.problems(maps: dream, home: "lapin-perdu", quests: Pali::Quest.all.select { it.era.dream? }), "ga_sphinx: ga_enigme (who starts it) can't be reached"
  end

  test "someone walled in, or out of the hall they're needed in, is found out" do
    walled = maps
    move(walled, "sineru") { it.merge!("x" => 1, "z" => 13) if it["npc"] == "cook" } # inside the hall's wall, by the kitchen corner
    walled["sineru"]["objects"] << { "model" => "block", "x" => 2, "z" => 13, "blocks" => true }
    walled["sineru"]["objects"] << { "model" => "block", "x" => 1, "z" => 12, "blocks" => true }
    assert_includes problems(walled), "bowl/ask: none of cook can be reached inside the dining-hall"

    outside = maps
    move(outside, "sineru") { it.merge!("x" => 12, "z" => 11) if it["npc"] == "cook" } # in the courtyard: reachable, but not her kitchen
    assert_includes problems(outside), "bowl/bring: none of cook can be reached inside the dining-hall"
  end

  test "a quest item no one and nothing gives is found out" do
    gone = maps
    gone["village"]["objects"].reject! { it["item"] == "goat" }
    assert_includes problems(gone), "goat/find: nothing to take gives goat"
  end

  test "a map you can't get to takes its people with it" do
    cut = maps
    cut["jetavana"]["objects"].each { it.delete("travel") }
    cut.each_value { |data| data["objects"].reject! { it["twin"] } } # nor by dreaming one's way round
    assert_includes problems(cut), "bowl: cook (who starts it) can't be reached"
  end

  test "a quest stays within its country: its people, and the things to find" do
    data = { "era" => "modern", "region" => "quebec", "name" => "Muddled", "starts" => [ "qc_cook" ],
             "steps" => [ { "id" => "ask", "npcs" => [ "fr_manager" ], "events" => [ "step_done" ] }, { "id" => "find", "action" => "take", "gives" => "hall-key" } ] }
    found = Pali::QuestCheck.problems(maps:, home: Pali::SeedMap::HOME, quests: [ Pali::Quest.new("muddled", data) ])
    assert_includes found, "muddled: fr_manager is in France, not Québec: quests stay within one region"
    assert_includes found, "muddled/find: nothing to take gives hall-key", "it lies in France"
  end

  def persona_problems(maps) = Pali::QuestCheck.persona_problems(maps:, home: Pali::SeedMap::HOME)

  test "everyone stands where they're said to, and everything they talk about is there to see" do
    assert_empty persona_problems(maps)
  end

  test "a missing place, or a manager out of his office, is found out" do
    broken = maps
    broken["sineru"]["objects"].reject! { it["model"] == "phone-locker" }
    move(broken, "sineru") { it.merge!("x" => 10, "z" => 15) if it["npc"] == "manager" }
    assert_includes persona_problems(broken), "manager: no phone-locker to be seen on sineru"
    assert_includes persona_problems(broken), "manager can't be reached inside the office"
  end
end
