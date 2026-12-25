module Pali
  # A player's conversation with one NPC (a persona), across visits and both
  # of the era's languages: every line said (utterances), and a summary of
  # the turns that have fallen out of the prompt's history.
  class Conversation < ApplicationRecord
    belongs_to :player
    has_many :utterances, -> { order(:id) }, dependent: :delete_all, inverse_of: :conversation

    validates :persona, inclusion: { in: ->(_) { Persona.all.map(&:id) } }

    # Where this player's NPC lines are broadcast: only to them (each of their tabs).
    def self.stream(player) = "#{WORLD}:conversation:#{player.id}"

    def self.with(player, persona)
      find_or_create_by!(player:, persona: persona.id)
    rescue ActiveRecord::RecordNotUnique
      retry
    end

    def npc = Persona.fetch(persona)

    # The learner's latest line has no reply yet (and was sent recently enough to still get one).
    def pending?(within: TalkConfig.current.pending_seconds.seconds)
      last = utterances.reorder(id: :desc).first
      last.present? && last.learner? && last.created_at > within.ago
    end

    # The last +limit+ turns in +language+, oldest first, as Pali::Prompt
    # wants them ([{player:, npc:}]): each learner line with the NPC's reply.
    # Tired lines aren't turns (no call was made).
    def history(language, limit: TalkConfig.current.history_turns, before: nil)
      lines = utterances.where(language: language.code).where.not(status: "tired")
      lines = lines.where(id: ...before.id) if before
      lines.last(limit * 4).each_cons(2).filter_map do |said, answer| # (room for unanswered lines)
        { player: said.text, npc: answer.text } if said.learner? && answer.npc?
      end.last(limit)
    end

    # Utterances not yet folded into the summary, oldest first.
    def unsummarised = summarised_through_id ? utterances.where("id > ?", summarised_through_id) : utterances
  end
end
