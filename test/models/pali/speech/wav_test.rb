require "test_helper"

class Pali::Speech::WavTest < ActiveSupport::TestCase
  include FakeOpenRouter::Helpers

  test "reads a WAV's format and length" do
    info = Pali::Speech::Wav.info(lab_wav(1.5))
    assert_equal [ 16_000, 1, 16, 1.5 ], info.to_h.values
    assert Pali::Speech::Wav.lab_format?(info)
  end

  test "knows what the lab doesn't record" do
    assert_not Pali::Speech::Wav.lab_format?(Pali::Speech::Wav.info(lab_wav(1, rate: 48_000)))
    assert_not Pali::Speech::Wav.lab_format?(Pali::Speech::Wav.info(lab_wav(1, channels: 2)))
    assert_nil Pali::Speech::Wav.info("OggS not a wav")
    assert_nil Pali::Speech::Wav.info("")
  end
end
