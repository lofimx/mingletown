require "test_helper"

class Pali::Speech::CatalogueTest < ActiveSupport::TestCase
  include FakeOpenRouter::Helpers

  TTS = Rails.root.join("test/fixtures/files/pali/speech_models.json").read
  STT = Rails.root.join("test/fixtures/files/pali/transcription_models.json").read

  test "TTS models give their voices, speed range and a format a browser plays; pcm-only ones are left out" do
    models = Pali::Speech::Catalogue.parse(TTS, kind: :tts)
    assert_equal %w[ hexgrad/kokoro-82m google/gemini-3.8-flash-tts elevenlabs/eleven-v4-turbo ], models.map(&:id)

    kokoro, gemini, eleven = models
    assert_equal %w[ af_alloy af_aoede af_bella ], kokoro.voices
    assert_equal [ 0.25, 4 ], kokoro.speed
    assert_equal "mp3", kokoro.tts_format
    assert_equal "wav", gemini.tts_format
    assert gemini.instructions
    assert_nil eleven.speed
  end

  test "STT models say whether they take keyterms" do
    gpt, parakeet = Pali::Speech::Catalogue.parse(STT, kind: :stt)
    assert gpt.keyterms
    assert_not parakeet.keyterms
  end

  test "the lists are fetched from OpenRouter's public listings" do
    fake = FakeOpenRouter.new.on("audio/speech/models", body: TTS)
    with_open_router(fake) do
      assert_equal 3, Pali::Speech::Catalogue.fetch(Pali::OpenRouter.configured, kind: :tts).size
      assert_equal :get, fake.requests.sole.method
    end
  end
end
