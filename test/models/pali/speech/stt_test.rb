require "test_helper"

class Pali::Speech::SttTest < ActiveSupport::TestCase
  include FakeOpenRouter::Helpers

  GPT, PARAKEET = Pali::Speech::Catalogue.parse(Rails.root.join("test/fixtures/files/pali/transcription_models.json").read, kind: :stt)

  test "the audio goes as base64, with the expected words as prompt and (where taken) keyterms" do
    body = Pali::Speech::Stt.request_body(model: GPT, audio: "RIFF", format: "wav", language: "hi", prompt: "namaste", keyterms: [ "namaste", "", "namaste", "jī" ])
    assert_equal({ model: "openai/gpt-4o-transcribe", input_audio: { data: "UklGRg==", format: "wav" }, language: "hi", prompt: "namaste", keyterms: %w[ namaste jī ] }, body)

    body = Pali::Speech::Stt.request_body(model: PARAKEET, audio: "RIFF", format: "wav", keyterms: [ "namo" ])
    assert_not body.key?(:keyterms) # Parakeet would reject them with a 400
    assert_not body.key?(:language)
  end

  test "the transcript comes with the audio's length and the cost" do
    fake = FakeOpenRouter.new.on("audio/transcriptions", body: { text: " नमस्ते ", usage: { seconds: 1.2, cost: 0.0001 } })
    with_open_router(fake) do
      transcript = Pali::Speech::Stt.transcribe(Pali::OpenRouter.configured, model: GPT, audio: "RIFF", format: "wav")
      assert_equal "नमस्ते", transcript.text
      assert_equal [ 1.2, 0.0001 ], [ transcript.seconds, transcript.cost ]
    end
  end

  test "hints a model refuses with a 400 are dropped in turn, keyterms first, and the transcript says which went" do
    fake = FakeOpenRouter.new.on("audio/transcriptions") do |request|
      body = request.json
      if body.key?("keyterms") || body["language"] == "sa" then FakeOpenRouter::Reply.new(400, { error: { message: "HTTP 400: Invalid request.", code: 400 } })
      else { text: "namo" }
      end
    end
    with_open_router(fake) do
      transcript = Pali::Speech::Stt.transcribe(Pali::OpenRouter.configured, model: GPT, audio: "RIFF", format: "wav", language: "sa", prompt: "namo", keyterms: [ "namo" ])
      assert_equal "namo", transcript.text
      assert_equal %i[ keyterms language ], transcript.dropped
      assert_equal [ %w[ keyterms language prompt ], %w[ language prompt ], %w[ prompt ] ], fake.sent("audio/transcriptions").map { (it.json.keys & %w[ keyterms language prompt ]).sort }
    end
  end

  test "a model that answers at once keeps every hint; other errors aren't retried; the last 400 is raised" do
    with_open_router(FakeOpenRouter.new.on("audio/transcriptions", body: { text: "namo" })) do |fake|
      assert_empty Pali::Speech::Stt.transcribe(Pali::OpenRouter.configured, model: GPT, audio: "RIFF", format: "wav", language: "hi", prompt: "namo").dropped
      assert_equal 1, fake.requests.size
    end
    with_open_router(FakeOpenRouter.new.on("audio/transcriptions", status: 404, body: { error: { message: "No endpoints found" } })) do |fake|
      assert_raises(Pali::OpenRouter::Error) { Pali::Speech::Stt.transcribe(Pali::OpenRouter.configured, model: GPT, audio: "RIFF", format: "wav", language: "hi") }
      assert_equal 1, fake.requests.size
    end
    with_open_router(FakeOpenRouter.new.on("audio/transcriptions", status: 400, body: { error: { message: "Invalid audio" } })) do |fake|
      error = assert_raises(Pali::OpenRouter::Error) { Pali::Speech::Stt.transcribe(Pali::OpenRouter.configured, model: GPT, audio: "RIFF", format: "wav", language: "hi", prompt: "namo") }
      assert_match "Invalid audio", error.message
      assert_equal 3, fake.requests.size # with both hints, without the language, bare
    end
  end
end
