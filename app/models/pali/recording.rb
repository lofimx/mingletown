# What a player said, whole, as the microphone gave it (a 16 kHz mono WAV):
# before anything was cut or made louder, and also when nothing was heard.
# With it, all we know of the moment, to find out why hearing goes wrong and
# to try other ways on the same clip (Pali::Backtest):
#
#   source     what they were using (SOURCES)
#   outcome    "heard", "empty" (the recogniser made nothing of it),
#              "nothing" (the browser found no voice in it), or the error
#   expected   what they were asked to say, if anything
#   truth      what they did say, once an admin has listened
#   context    where they were, the last lines said to them, their quests
#   telemetry  the browser's side: opened_ms, warm, microphone (settings),
#              levels (RMS every 50 ms), cut ([from, to] in samples: what
#              was sent) and gain, stopped (why)
#   doubts     what may have gone wrong (Doubts)
#   answers    { "engine|cut": text } from back-tests
#
# Players are told (Settings, and beside the microphone), and may switch it
# off. Kept KEPT_FOR, or for good once an admin has written down the truth.
class Pali::Recording < ApplicationRecord
  self.table_name = "pl_recordings"

  SOURCES = %w[ conversation card spell sewing book order recital ].freeze
  KEPT_FOR = 90.days
  A_DAY = 500 # of one player's
  MAX_SECONDS = 61
  LAST_LINES = 4

  belongs_to :player, class_name: "Pali::Player"
  belongs_to :hearing, class_name: "Pali::Hearing", optional: true
  has_one_attached :audio

  validates :source, inclusion: { in: SOURCES }
  validates :language, inclusion: { in: -> { Pali::Language.all.map(&:code) } }
  validates :outcome, format: { with: /\A[a-z0-9_]{1,30}\z/ }
  validates :seconds, numericality: { greater_than: 0, less_than_or_equal_to: MAX_SECONDS }
  validates :expected, :truth, :note, length: { maximum: 2000 }

  before_validation(on: :create) { self.doubts = Pali::Recording::Doubts.of(telemetry:, outcome:, seconds:, again: again?) }

  scope :stale, ->(now = Time.current) { where(truth: nil, created_at: ...(now - KEPT_FOR)) }
  scope :referenced, -> { where.not(truth: nil).or(where.not(expected: [ nil, "" ]).where(outcome: "heard")) }

  class << self
    # Keeps +audio+ (bytes), or nil if it isn't a recording we'd keep, or they've enough today.
    def keep(player:, audio:, telemetry: {}, **attributes)
      info = Pali::Speech::Wav.info(audio)
      return unless Pali::Speech::Wav.lab_format?(info) && where(player:, created_at: Time.current.utc.beginning_of_day..).count < A_DAY

      recording = new(player:, seconds: info.seconds, telemetry: Pali::Recording::Telemetry.clean(telemetry), context: context_of(player, attributes[:persona]), **attributes)
      recording.audio.attach(io: StringIO.new(audio), filename: "whole.wav", content_type: "audio/wav", identify: false)
      recording if recording.save
    end

    def sweep = stale.find_each(&:destroy!)

    private

    def context_of(player, persona)
      lines = persona ? Pali::Utterance.joins(:conversation).where(conversation: { player_id: player.id, persona: }).order(id: :desc).limit(LAST_LINES).reverse : []
      { map: player.map&.slug, lines: lines.map { { speaker: it.speaker, text: it.text, at: it.created_at.iso8601 } },
        quests: Pali::QuestState.where(player:, done_at: nil).pluck(:quest, :step).to_h }
    end
  end

  # What was heard at the time, or nil.
  def heard = hearing&.text

  # What it should have been, if we know: what was said, else what they were asked to say.
  def reference = truth.presence || expected.presence

  def language_value = Pali::Language.fetch(language)

  # What the recogniser was sent (+whole+: what it might have been): cut and made louder as the browser did.
  def sent(whole: false)
    bytes = audio.download
    cut = telemetry["cut"]
    return bytes if whole || cut.blank?

    Pali::Speech::Wav.clip(bytes, *cut, gain: telemetry["gain"] || 1)
  end

  private

  # Tried again at once: they weren't heard right, or not at all.
  def again?
    return false unless player

    last = self.class.where(player:, source:).order(id: :desc).first
    last.present? && last.created_at > (seconds.to_f + 15).seconds.ago && last.outcome != "heard"
  end
end
