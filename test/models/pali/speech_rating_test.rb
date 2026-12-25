require "test_helper"

class Pali::SpeechRatingTest < ActiveSupport::TestCase
  def rating(**attributes)
    Pali::SpeechRating.new(user: User.claimed("Ada") || claimed("Ada"), language: "pi", text: "namo", engine: "kitten-nano", voice: "priya", feed: "phonemes", score: 4, **attributes)
  end

  test "scores are 1 to 5, for a language and feed the lab knows" do
    assert rating.valid?
    assert_not rating(score: 6).valid?
    assert_not rating(feed: "ssml").valid?
    assert_not rating(language: "en").valid?
  end
end
