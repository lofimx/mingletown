# A recording made in the speech lab for the ASR eval set (and later for
# fine-tuning): a 16 kHz mono WAV, what was said (canonical text), and the
# speaker's consent to that use; whether they're fluent or a learner, and
# what a learner meant to say if it differs from what they said; and, for
# French, which French (accent: Québec's fr-CA or France's fr-FR). Only ever recorded in the lab, never from
# calls; what players say in the world is Pali::Recording's; deleting it deletes the audio.
class Pali::SpeechClip < ApplicationRecord
  MAX_SECONDS = 60
  ACCENTS = { "fr" => %w[ fr-CA fr-FR ] }.freeze
  FLUENCIES = %w[ fluent learner ].freeze
  MAX_BYTES = 4.megabytes # a minute at 16 kHz, 16-bit mono is 1.9 MB
  CONSENT = "The speaker agrees that this recording and what they said may be used to test and train speech " \
            "recognition for Mingle Town's Pali world, and shared with the people doing that work. " \
            "They can ask for it to be deleted at any time.".freeze

  belongs_to :user
  has_one_attached :audio

  attribute :consent, :boolean, default: false
  before_validation(on: :create) { self.consented_at ||= Time.current if consent }

  validates :language, inclusion: { in: -> { Pali::Language.all.map(&:code) } }
  validates :transcript, :speaker, presence: true
  validates :fluency, inclusion: { in: FLUENCIES }
  normalizes :accent, with: ->(accent) { accent.presence }
  validates :accent, inclusion: { in: ->(clip) { ACCENTS.fetch(clip.language, []) } }, allow_nil: true
  validates :consent, acceptance: { accept: true, message: "is needed: tick the box to say the speaker agrees" }, on: :create
  validates :seconds, numericality: { greater_than: 0, less_than_or_equal_to: MAX_SECONDS }
  validate :audio_is_a_small_wav

  # A new clip from the lab's upload: its length comes from the WAV itself.
  def self.recorded(user:, file:, **attributes)
    bytes = file.read
    info = Pali::Speech::Wav.info(bytes)
    clip = new(user:, seconds: info&.seconds || 0, **attributes)
    clip.audio.attach(io: StringIO.new(bytes), filename: "clip.wav", content_type: "audio/wav", identify: false) if Pali::Speech::Wav.lab_format?(info)
    clip
  end

  def language_value = Pali::Language.fetch(language)

  # The transcript in the script a recogniser is trained on.
  def text(script) = script == "devanagari" && language_value.indic? ? Pali::Script.to_devanagari(transcript, language_value) : transcript

  # What they meant to say: what they said, unless a learner meant something else.
  def intended = meant.presence || transcript

  def as_json(*)
    slice(:id, :language, :transcript, :speaker, :seconds, :fluency, :meant, :accent).merge(devanagari: text("devanagari"), at: created_at.iso8601)
  end

  private

  def audio_is_a_small_wav
    return errors.add(:audio, "is missing, or isn't a 16 kHz mono WAV recording") unless audio.attached?

    errors.add(:audio, "must be a 16 kHz mono WAV recording") unless audio.blob.content_type == "audio/wav"
    errors.add(:audio, "is too large") if audio.blob.byte_size > MAX_BYTES
  end
end
