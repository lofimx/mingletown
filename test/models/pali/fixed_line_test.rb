require "test_helper"

class Pali::FixedLineTest < ActiveSupport::TestCase
  test "every fixed line is a valid reply in every language" do
    Pali::FixedLine::KINDS.product(Pali::Language.all).each do |kind, language|
      reply = Pali::FixedLine.reply(kind, language)
      assert reply.valid?, "#{kind} in #{language.name}: #{reply.errors.join("; ")}"
      assert reply.gesture.present?
    end
  end

  test "a line reads as one sentence or two" do
    assert_equal "Kiṃ? Puna vadehi.", Pali::FixedLine.reply(:puzzled, Pali::Language.fetch("pi")).text
    assert_equal "आज इतना ही। कल फिर बात करेंगे।", Pali::FixedLine.reply(:tired, Pali::Language.fetch("hi")).text
  end
end
