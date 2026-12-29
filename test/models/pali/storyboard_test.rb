require "test_helper"

# The storyboard (doc/storyboard.md) and the game say the same.
class Pali::StoryboardTest < ActiveSupport::TestCase
  LAPIN = <<~MD
    ### The lost bunny · Le lapin perdu (`ga_lapin`)
    Lapin-Perdu, le parc. Starts with Pompon, Biscotte. She hid too well.

    1. `ask`, with Pompon, Biscotte: she's lost: find her? *Easy.*
    2. `find`, with Noisette: « Chut ! » *Easy. Hidden.*
    3. `tell`, with Pompon, Biscotte: they're overjoyed. *Easy. Gives: gate key.*
  MD

  def game(*ids) = Pali::Storyboard.of_game(quests: ids.map { Pali::Quest.fetch(it) })

  def quest_differences(text, *ids) = Pali::Storyboard.parse(text).differences(game(*ids)).reject { it.include?("prize") }

  test "the storyboard and the game agree (bin/rails pali:storyboard says the same)" do
    assert_empty Pali::Storyboard.current.differences, "edit doc/storyboard.md, or the game"
  end

  test "what's written is read back" do
    assert_empty quest_differences(LAPIN, "ga_lapin")
  end

  test "a changed name, step or reward is told, whichever side changed" do
    assert_match(/titles: the storyboard says “The lost hare, Le lapin perdu”/, quest_differences(LAPIN.sub("bunny", "hare"), "ga_lapin").sole)
    assert_match(/step 3: .*Gives: ruby.*Gives: gate key/, quest_differences(LAPIN.sub("gate key", "ruby"), "ga_lapin").sole)
    assert_match(/step 3: the storyboard says “nothing”/, quest_differences(LAPIN.lines[..-2].join, "ga_lapin").sole)
  end

  test "a quest on one side only is told; an idea, without an id, isn't" do
    assert_equal [ "ga_troll: a quest only in the game" ], quest_differences(LAPIN, "ga_lapin", "ga_troll")
    assert_equal [ "ga_lapin: a quest only in the storyboard" ], quest_differences(LAPIN)
    assert_empty quest_differences("#{LAPIN}\n### The singing teapot (idea)\nStarts with Vanille.\n1. `ask`, with Vanille: why?", "ga_lapin")
  end

  test "what's great to have, and which quests give it" do
    prizes = Pali::Storyboard.of_game.prizes
    assert_equal [ "fire", "feu", [ "ga_dragon" ], [] ], prizes["feu"].deconstruct_keys(nil).values
    assert_equal [ "stick", [] ], [ prizes["baton"].name, prizes["baton"].from ]
    assert_equal [ "La route des Songes" ], prizes["panier"].opens
    assert_nil prizes["menthe"]
  end
end
