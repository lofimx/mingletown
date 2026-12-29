require "test_helper"

class Pali::OutfitTest < ActiveSupport::TestCase
  def described(text) = Pali::Outfit.described(text)

  test "a hat, its colour, and what's on it" do
    assert_equal({ "head" => { "piece" => "chapeau", "colour" => "vert", "sparkle" => "etoiles" } }, described("Je voudrais un chapeau vert avec des étoiles !"))
    assert_equal({ "head" => { "piece" => "chapeau", "colour" => "violet" } }, described("un chapeau"))
  end

  test "a hat and a cape, each with its own words" do
    outfit = described("un chapeau rouge et une cape bleue avec des lunes")
    assert_equal %w[ rouge bleu ], [ outfit["head"]["colour"], outfit["back"]["colour"] ]
    assert_equal [ nil, "lunes" ], [ outfit["head"]["sparkle"], outfit["back"]["sparkle"] ]
  end

  test "near enough is heard; nothing at all is nothing to make; rien takes it off" do
    assert_equal "chapeau", described("un chapo, chapeaux verts")["head"]["piece"]
    assert_equal "vert", described("des ailes vertes")["back"]["colour"]
    assert_nil described("bonjour madame")
    assert_nil described("")
    assert_equal({}, described("rien"))
  end

  test "only our own pieces are ever shown" do
    assert_nil Pali::Outfit.valid("head" => { "piece" => "cape", "colour" => "vert" })
    assert_nil Pali::Outfit.valid("head" => { "piece" => "chapeau", "colour" => "<b>" })
    assert_nil Pali::Outfit.valid(nil)
  end

  test "the browser knows the same pieces, colours and sparkles" do
    client = Rails.root.join("app/frontend/pali/core/Outfits.ts").read
    keys = ->(name) { client[/export const #{name} = \{(.*?)\n\} as const/m, 1].scan(/(?:^|[{,] )\s*"?([a-z-]+)"?: \{/).flatten }
    assert_equal Pali::Outfit::PIECES.keys.sort, keys.("PIECES").sort
    assert_equal Pali::Outfit::COLOURS.keys.sort, keys.("COLOURS").sort
    assert_equal Pali::Outfit::SPARKLES.keys.sort, keys.("SPARKLES").sort
  end
end
