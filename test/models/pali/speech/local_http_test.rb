require "test_helper"

class Pali::Speech::LocalHttpTest < ActiveSupport::TestCase
  include FakeOpenRouter::Helpers

  test "posts the WAV with the language and prompt, and reads the text" do
    fake = FakeOpenRouter.new.on("localhost:9000", body: { text: "namo tassa " })
    transcript = Pali::Speech::LocalHttp.new(url: "http://localhost:9000/transcribe", transport: fake)
                                        .transcribe(audio: "RIFF", language: Pali::Language.fetch("pi"), prompt: "namo tassa")
    assert_equal "namo tassa", transcript.text
    request = fake.requests.sole
    assert_equal "http://localhost:9000/transcribe?language=pi&prompt=namo+tassa", request.url
    assert_equal "audio/wav", request.headers["Content-Type"]
    assert_equal "RIFF", request.body
  end

  test "anything but JSON with text is an error" do
    fake = FakeOpenRouter.new.on("localhost", body: "boom", status: 500, content_type: "text/plain")
    assert_raises(Pali::OpenRouter::Error) { Pali::Speech::LocalHttp.new(url: "http://localhost/x", transport: fake).transcribe(audio: "", language: Pali::Language.fetch("pi")) }
  end

  test "it isn't configured in tests" do
    assert_nil Pali::Speech::LocalHttp.configured
  end
end
