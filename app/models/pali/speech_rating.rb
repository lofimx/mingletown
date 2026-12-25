# One voice's score (1–5) in a blind comparison in the speech lab.
class Pali::SpeechRating < ApplicationRecord
  FEEDS = %w[ phonemes devanagari latin text ].freeze

  belongs_to :user

  validates :language, inclusion: { in: -> { Pali::Language.all.map(&:code) } }
  validates :text, :engine, presence: true
  validates :feed, inclusion: { in: FEEDS }
  validates :score, inclusion: { in: 1..5 }

  def as_json(*) = slice(:language, :engine, :voice, :feed, :score).merge(at: created_at.iso8601)
end
