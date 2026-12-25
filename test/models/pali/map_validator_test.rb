require "test_helper"

class Pali::MapValidatorTest < ActiveSupport::TestCase
  def map(era: "ancient", ground: "ground/grass", objects: [], **extra)
    { "era" => era, "width" => 4, "height" => 4, "spawn" => { "x" => 0, "z" => 0 },
      "ground" => (0..3).flat_map { |x| (0..3).map { |z| { "model" => ground, "x" => x, "z" => z } } },
      "objects" => objects, "portals" => [], **extra }
  end

  def check(data) = Pali::MapValidator.call(data, destinations: {})

  test "keeps the era and place, and fills in blocking from the catalogue" do
    result = check(map(objects: [ { "model" => "house", "x" => 2, "z" => 2 }, { "model" => "mat", "x" => 1, "z" => 2 } ],
                       "place" => { "text" => "Gāma", "lang" => "pi" }))
    assert result.ok?, result.errors.inspect
    assert_equal "ancient", result.map_data["era"]
    assert_equal({ "text" => "Gāma", "lang" => "pi" }, result.map_data["place"])
    assert_equal [ true, false ], result.map_data["objects"].map { it["blocks"] }
    assert_equal 0, result.map_data["objects"].first["rot"]
  end

  test "needs an era" do
    assert_includes check(map(era: "medieval")).errors, "The era must be ancient or modern or dream."
  end

  test "refuses unknown models, and ground and objects in each other's places" do
    errors = check(map(objects: [ { "model" => "spaceship", "x" => 1, "z" => 1 }, { "model" => "ground/path", "x" => 2, "z" => 1 } ])).errors
    assert_includes errors, "The object at 1, 1 has an unknown model."
    assert_includes errors, "The object at 2, 1 is ground."
    assert_includes check(map(ground: "tree")).errors, "The ground tile at 0, 0 isn't ground."
  end

  test "keeps each era free of the other's things" do
    errors = check(map(objects: [ { "model" => "jeep", "x" => 1, "z" => 1 } ])).errors
    assert_includes errors, "The object at 1, 1 (jeep) doesn't belong in Ancient India, in the time of the Buddha."
    assert_includes check(map(era: "modern", ground: "ground/courtyard")).errors.first, "doesn't belong in Today"
    assert check(map(era: "modern", objects: [ { "model" => "tree", "x" => 1, "z" => 1 } ])).ok?
  end

  test "a place needs a name and a known language" do
    assert_includes check(map("place" => { "text" => "", "lang" => "pi" })).errors.first, "The place needs a name"
    assert_includes check(map("place" => { "text" => "Gāma", "lang" => "xx" })).errors.first, "The place needs a name"
  end

  test "signs keep their text" do
    result = check(map(objects: [ { "model" => "sign", "x" => 1, "z" => 1, "sign" => { "text" => "Namo!" } } ]))
    assert_equal({ "text" => "Namo!", "dynamic" => false }, result.map_data["objects"].first["sign"])
  end

  test "people are personas of the map's era, and always in the way" do
    result = check(map(objects: [ { "model" => "npc", "x" => 1, "z" => 1, "npc" => "potter", "blocks" => false, "sign" => { "text" => "hi" } } ]))
    assert result.ok?, result.errors.inspect
    assert_equal({ "model" => "npc", "x" => 1, "z" => 1, "rot" => 0, "blocks" => true, "npc" => "potter" }, result.map_data["objects"].first)

    assert_includes check(map(objects: [ { "model" => "npc", "x" => 1, "z" => 1, "npc" => "nobody" } ])).errors.first, "The person at 1, 1 needs to be someone"
    assert_equal [ "Karma Bhutia (at 1, 1) doesn't live in Ancient India, in the time of the Buddha." ],
                 check(map(objects: [ { "model" => "npc", "x" => 1, "z" => 1, "npc" => "manager" } ])).errors
  end

  test "a meditation place's travel leads to a map of the space, arriving inside it" do
    cell = ->(travel) { map(objects: [ { "model" => "cell", "x" => 1, "z" => 1, "travel" => travel } ]) }
    good = { "to" => "sineru", "label" => "Dhamma Sineru, today", "arrive" => { "x" => 5, "z" => 6 }, "extra" => 1 }
    result = Pali::MapValidator.call(cell.(good), destinations: { "sineru" => { "width" => 24, "height" => 18 } })
    assert result.ok?, result.errors.inspect
    assert_equal [ good.except("extra").merge("flag" => nil) ], result.map_data["objects"].sole["travel"]

    errors = ->(travel) { Pali::MapValidator.call(cell.(travel), destinations: { "sineru" => { "width" => 4, "height" => 4 } }).errors }
    assert_includes errors.(good), "The travel at 1, 1 needs an arrival point inside sineru."
    assert_includes errors.(good.merge("to" => "nowhere")), "The travel at 1, 1 leads to a map that doesn't exist."
    assert_includes errors.(good.merge("label" => "")), "The travel at 1, 1 needs a label (up to 40 characters)."
    assert_includes errors.("sineru"), "The travel at 1, 1 must be a list of ways (up to 8)."
    assert_includes errors.([ "sineru" ]), "Each way of the travel at 1, 1 must be an object."
    near = good.merge("arrive" => { "x" => 1, "z" => 1 })
    assert_empty errors.(near.merge("flag" => "quebec"))
    assert_match "two ways to the same place", errors.([ near, near ]).join
    assert_match "unknown flag", errors.(near.merge("flag" => "narnia")).join
  end

  test "only meditation places travel, and only things to take give items, known ones" do
    result = check(map(objects: [ { "model" => "house", "x" => 1, "z" => 1, "travel" => { "to" => "x" }, "item" => "goat" },
                                  { "model" => "animals/goat", "x" => 2, "z" => 2, "item" => "goat" },
                                  { "model" => "animals/goat", "x" => 3, "z" => 3, "item" => "dragon" } ]))
    assert result.ok?, result.errors.inspect
    house, kali, stray = result.map_data["objects"]
    assert_equal [ nil, nil ], house.values_at("travel", "item")
    assert_equal [ "goat", nil ], [ kali["item"], stray["item"] ]
    assert_equal [ "take", nil ], [ Pali::Usables.describe(kali)&.fetch("kind"), Pali::Usables.describe(stray) ]
  end

  test "meditating: where, with the verb the button says, and where it can take you" do
    assert_equal({ "kind" => "meditate", "name" => "meditation cell", "verb" => "meditate in", "travel" => [ { "to" => "sineru", "label" => "Today", "flag" => nil } ] },
                 Pali::Usables.describe({ "model" => "cell", "travel" => { "to" => "sineru", "label" => "Today", "arrive" => { "x" => 1, "z" => 1 } } }))
    assert_equal({ "kind" => "meditate", "name" => "mat", "verb" => "meditate on" }, Pali::Usables.describe({ "model" => "mat" }))
    assert_equal "meditate under", Pali::Usables.describe({ "model" => "bodhi-tree" })["verb"]
  end

  test "a map is in a region, India unless it says; with its era, people and things" do
    assert_equal "india", check(map).map_data["region"]
    result = check(map(era: "modern", "region" => "japan", "place" => { "text" => "睦沢", "lang" => "ja", "reading" => "むつざわ" }, ground: "ground/snow"))
    assert_not result.ok?, "snow is Québec's"
    assert_match "doesn't belong", result.errors.first
    assert_not check(map(era: "modern", "region" => "narnia")).ok?
    assert_not check(map(era: "ancient", "region" => "quebec", ground: "ground/snow")).ok?, "only India has an ancient era"

    abroad = check(map(era: "modern", "region" => "quebec", ground: "ground/snow", objects: [ { "model" => "npc", "x" => 1, "z" => 1, "npc" => "cook" } ]))
    assert_match "doesn't live in", abroad.errors.sole
  end

  test "a Japanese place keeps its reading" do
    data = map(era: "modern", "region" => "japan", ground: "ground/gravel-jp", "place" => { "text" => "睦沢", "lang" => "ja", "reading" => "むつざわ" })
    result = check(data)
    assert result.ok?, result.errors.inspect
    assert_equal({ "text" => "睦沢", "lang" => "ja", "reading" => "むつざわ" }, result.map_data["place"])
  end
end
