module Pali
  # One line of a conversation, by the learner or the NPC, as plain text and
  # tokens (Pali::Reply's: text, lemma, gloss, grammar). An NPC's line also
  # keeps its gesture and events, how it was had (status: ok, retried,
  # fallback, tired) and what the model reported.
  class Utterance < ApplicationRecord
    SPEAKERS = %w[ learner npc ].freeze
    STATUSES = %w[ ok retried fallback tired ].freeze

    belongs_to :conversation

    validates :speaker, inclusion: { in: SPEAKERS }
    validates :status, inclusion: { in: STATUSES }
    validates :language, inclusion: { in: Language.all.map(&:code) }
    validates :text, presence: true

    scope :learners, -> { where(speaker: "learner") }

    def learner? = speaker == "learner"
    def npc? = speaker == "npc"

    # What the learner held out as they said it (Pali::Gift), or nil.
    def gift = Gift.from(events)

    def lemmas = tokens.filter_map { it["lemma"] if it["text"].to_s.match?(/\p{L}/) }

    # As the conversation panel shows it.
    def as_wire
      { id:, speaker:, language:, text:, tokens:, gesture:, at: created_at.iso8601 }
    end
  end
end
