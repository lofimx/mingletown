require "test_helper"

class Pali::Speech::CleanupTest < ActiveSupport::TestCase
  include FakeOpenRouter::Helpers

  PALI = Pali::Language.fetch("pi")
  HINDI = Pali::Language.fetch("hi")

  test "the prompt fixes only recognition errors, never the learner's" do
    system, user = Pali::Speech::Cleanup.messages(language: PALI, heard: "बुद्धं सरणं", expected: "buddhaṃ saraṇaṃ gacchāmi", known: %w[ buddha ])
    assert_match "Never fix the learner's own mistakes", system[:content]
    assert_match "in Pali in IAST", system[:content]
    assert_equal "Heard: बुद्धं सरणं\nExpected (roughly): buddhaṃ saraṇaṃ gacchāmi\nWords the learner knows: buddha", user[:content]
  end

  test "the reply becomes canonical text: Hindi's Devanagari is read as Latin" do
    result = Pali::Speech::Cleanup.parse({ text: "नमस्ते", changed: false }.to_json, language: HINDI)
    assert_equal Pali::Script.normalise("नमस्ते", HINDI), result.text
    assert_not result.changed
    assert_nil Pali::Speech::Cleanup.parse({ text: "x" }.to_json, language: HINDI)
    assert_nil Pali::Speech::Cleanup.parse("not json", language: HINDI)
  end

  test "cleaning asks the model at temperature 0, where the model takes a temperature (else no provider would answer)" do
    models = { data: [ { id: "vendor/tempered", supported_parameters: %w[ temperature response_format ] }, { id: "anthropic/claude-haiku-5.5", supported_parameters: %w[ response_format ] } ] }
    reply = { model: "h", choices: [ { message: { content: { text: "buddhaṃ saraṇaṃ", changed: true }.to_json } } ] }
    { "vendor/tempered" => 0, "anthropic/claude-haiku-5.5" => nil }.each do |model, temperature|
      with_open_router(FakeOpenRouter.new.on("models", body: models).on("chat/completions", body: reply)) do |fake|
        result = Pali::Speech::Cleanup.clean(Pali::Llm.configured, model:, language: PALI, heard: "बुद्धं सरणं")
        assert_equal "buddhaṃ saraṇaṃ", result.text
        sent = fake.sent("chat/completions").sole.json
        temperature ? assert_equal(temperature, sent["temperature"], model) : assert_not(sent.key?("temperature"), model)
      end
    end
  end
end
