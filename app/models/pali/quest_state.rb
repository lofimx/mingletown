module Pali
  # How far one player is through one quest: +step+ is the next step to do
  # (the quest's size once it's done).
  class QuestState < ApplicationRecord
    belongs_to :player

    validates :quest, inclusion: { in: ->(_) { Quest.all.map(&:id) } }

    def done? = done_at.present?
  end
end
