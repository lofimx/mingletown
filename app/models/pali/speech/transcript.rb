# What a speech engine heard: the raw text, how long the audio was, what it
# cost, how long it took, and which hints the model refused and went
# without (Pali::Speech::Stt).
Pali::Speech::Transcript = Data.define(:text, :seconds, :cost, :ms, :dropped) do
  def initialize(text:, seconds:, cost:, ms:, dropped: [])
    super
  end
end
