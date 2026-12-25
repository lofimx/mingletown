require "test_helper"

class Pali::SpeechClipTest < ActiveSupport::TestCase
  include FakeOpenRouter::Helpers

  def upload(bytes) = Rack::Test::UploadedFile.new(StringIO.new(bytes), "audio/wav", original_filename: "clip.wav")

  def clip(bytes: lab_wav(1.25), **attributes)
    Pali::SpeechClip.recorded(user: User.claimed("Ada") || claimed("Ada"), file: upload(bytes), language: "pi", transcript: "namo tassa", speaker: "Ada", consent: true, **attributes)
  end

  test "a consented 16 kHz recording is kept, its length read from the WAV" do
    c = clip
    assert c.save, c.errors.full_messages.to_sentence
    assert_in_delta 1.25, c.seconds
    assert c.consented_at
    assert_equal "नमो तस्स", c.text("devanagari")
    assert_equal "namo tassa", c.text("latin")
  end

  test "no consent, no clip" do
    c = clip(consent: false)
    assert_not c.valid?
    assert_match "tick the box", c.errors[:consent].sole
  end

  test "only the lab's format, and not too long" do
    assert_match "16 kHz mono", clip(bytes: lab_wav(1, rate: 44_100)).tap(&:valid?).errors[:audio].sole
    assert clip(bytes: lab_wav(61)).tap(&:valid?).errors[:seconds].any?
    assert clip(language: "en").tap(&:valid?).errors[:language].any?
  end
end
