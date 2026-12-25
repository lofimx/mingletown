# A learner's level (1–5) in a language, from how many of its words they
# know: NPCs speak to them accordingly (prompts/world.md). Held at 1 while
# they mostly write English, whatever they know. Pure.
module Pali::Level
  BANDS = [ 25, 100, 300, 800 ].freeze # known words to reach levels 2, 3, 4 and 5
  ENGLISH_HOLD = 0.5 # share of recent lines in English

  def self.of(known:, english_share: 0.0)
    return 1 if english_share > ENGLISH_HOLD

    1 + BANDS.count { known >= it }
  end
end
