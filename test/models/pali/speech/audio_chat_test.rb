require "test_helper"

class Pali::Speech::AudioChatTest < ActiveSupport::TestCase
  include FakeOpenRouter::Helpers

  PALI = Pali::Language.fetch("pi")

  test "the clip goes in as input audio, with what the learner was probably saying" do
    system, user = Pali::Speech::AudioChat.messages(language: PALI, audio: "RIFF", format: "wav", expected: "buddhaṃ saraṇaṃ gacchāmi", known: %w[ buddha dhamma ])
    assert_match "IAST", system[:content]
    assert_match "don't correct their grammar", system[:content]
    text, audio = user[:content]
    assert_equal "The learner was probably saying something like: buddhaṃ saraṇaṃ gacchāmi\nWords the learner knows: buddha, dhamma", text[:text]
    assert_equal({ type: "input_audio", input_audio: { data: "UklGRg==", format: "wav" } }, audio)
  end

  test "Hindi is transcribed in Devanagari" do
    assert_match "Devanagari", Pali::Speech::AudioChat.messages(language: Pali::Language.fetch("hi"), audio: "x", format: "wav").first[:content]
  end

  test "transcribing asks for strict JSON and reads the text" do
    fake = FakeOpenRouter.new.on("chat/completions", body: { model: "g", choices: [ { message: { content: { text: "buddhaṃ" }.to_json } } ], usage: { cost: 0.0002 } })
    with_open_router(fake) do
      transcript = Pali::Speech::AudioChat.transcribe(Pali::Llm.configured, model: "google/gemini-3.8-flash", language: PALI, audio: "RIFF", format: "wav")
      assert_equal "buddhaṃ", transcript.text
      assert_equal 0.0002, transcript.cost
      assert_equal "transcript", fake.requests.sole.json.dig("response_format", "json_schema", "name")
    end
  end
end
