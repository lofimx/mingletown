require "test_helper"

class Pali::Speech::TtsTest < ActiveSupport::TestCase
  include FakeOpenRouter::Helpers

  MODELS = Pali::Speech::Catalogue.parse(Rails.root.join("test/fixtures/files/pali/speech_models.json").read, kind: :tts)

  def model(id) = MODELS.find { it.id == id }

  test "the request sends only the options the model takes" do
    assert_equal({ model: "hexgrad/kokoro-82m", input: "नमो", response_format: "mp3", voice: "hf_alpha", speed: 0.8 },
                 Pali::Speech::Tts.request_body(model: model("hexgrad/kokoro-82m"), input: "नमो", voice: "hf_alpha", speed: "0.8", instructions: "slowly"))
    assert_equal({ model: "google/gemini-3.8-flash-tts", input: "नमो", response_format: "wav", instructions: "slowly" },
                 Pali::Speech::Tts.request_body(model: model("google/gemini-3.8-flash-tts"), input: "नमो", speed: "1.5", instructions: "slowly"))
  end

  test "the answer is the audio itself" do
    fake = FakeOpenRouter.new.on("audio/speech", body: "ID3audio", content_type: "audio/mpeg")
    with_open_router(fake) do
      audio = Pali::Speech::Tts.speak(Pali::OpenRouter.configured, model: model("hexgrad/kokoro-82m"), input: "namo")
      assert_equal "ID3audio".b, audio.data
      assert_equal "audio/mpeg", audio.content_type
    end
  end

  test "an error, or JSON where audio was expected, raises" do
    response = Pali::OpenRouter::Response.new(status: 400, content_type: "application/json", body: { error: { message: "Unknown voice" } }.to_json, ms: 1)
    assert_equal "400: Unknown voice", assert_raises(Pali::OpenRouter::Error) { Pali::Speech::Tts.parse(response) }.message
    assert_raises(Pali::OpenRouter::Error) { Pali::Speech::Tts.parse(response.with(status: 200)) }
  end
end
