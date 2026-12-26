module Pali
  # A merveille a player has (kind: a Pali::Merveille key), and how many
  # times they've been given it (more than once only when they have them all).
  class OwnedMerveille < ApplicationRecord
    self.table_name = "pl_merveilles"

    belongs_to :player

    validates :kind, inclusion: { in: ->(_) { Merveille.all.map(&:key) } }

    # Gives +player+ one (Merveille.pick), and returns it. Their first follows them at once.
    def self.give(player, random: Random.new)
      merveille = Merveille.pick(where(player:).pluck(:kind), random:)
      owned = find_or_initialize_by(player:, kind: merveille.key)
      owned.persisted? ? owned.increment!(:count) : owned.save!
      player.update!(companion: merveille.key) unless player.companion
      merveille
    end
  end
end
