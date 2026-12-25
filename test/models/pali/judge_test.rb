require "test_helper"

class Pali::JudgeTest < ActiveSupport::TestCase
  PALI = Pali::Language.fetch("pi")

  test "the judge is asked about one step, with its rubric and the transcript" do
    messages = Pali::Judge.messages(language: PALI, rubric: "The learner asked where the goat is.",
                                    transcript: [ { speaker: "learner", text: "kahaṃ ajo?" }, { speaker: "npc", text: "khette." } ])
    system, user = messages

    assert_equal %w[ system user ], messages.map { it[:role] }
    assert_includes system[:content], "Pali"
    assert_includes user[:content], "The learner asked where the goat is."
    assert_includes user[:content], "Learner: kahaṃ ajo?\nNPC: khette."
  end

  test "a verdict is yes or no with a reason; anything else is no verdict" do
    verdict = Pali::Judge.parse({ done: true, reason: "asked kahaṃ ajo" }.to_json)
    assert verdict.done
    assert_equal "asked kahaṃ ajo", verdict.reason

    assert_nil Pali::Judge.parse("yes")
    assert_nil Pali::Judge.parse({ done: "yes" }.to_json)
  end
end
