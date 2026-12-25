require "test_helper"

class Pali::CachedAudioTest < ActiveSupport::TestCase
  AUDIO = Pali::Speech::Tts::Audio.new(data: "ID3".b, content_type: "audio/mpeg")

  test "a line is made once, then served from the cache" do
    digest = Pali::CachedAudio.digest(model: "m", input: "namo", voice: "v")
    made = 0
    2.times do |i|
      audio, cached = Pali::CachedAudio.fetch(digest:, model: "m", voice: "v", language: "pi") { made += 1; AUDIO }
      assert_equal "ID3".b, audio.data
      assert_equal i == 1, cached
    end
    assert_equal 1, made
  end

  test "the digest covers every option, in any order" do
    assert_equal Pali::CachedAudio.digest(a: 1, b: 2), Pali::CachedAudio.digest(b: 2, a: 1)
    assert_not_equal Pali::CachedAudio.digest(a: 1, b: 2), Pali::CachedAudio.digest(a: 1, b: 3)
  end
end
