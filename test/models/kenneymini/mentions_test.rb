require "test_helper"

class Kenneymini::MentionsTest < ActiveSupport::TestCase
  test "finds @names, lowercased and unique" do
    assert_equal %w[ alice bob ], Kenneymini::Mentions.keys_in("hi @Alice and @bob, @ALICE again")
  end

  test "ignores emails and bare @" do
    assert_empty Kenneymini::Mentions.keys_in("mail me at a@example.com @ @x")
  end

  test "keeps only known names when asked" do
    known = ->(keys) { keys & %w[ alice ] }
    assert_equal %w[ alice ], Kenneymini::Mentions.keys_in("@alice @ghost", known: known)
  end
end
