module Pali
  # Something a player keeps in their castle, in the bedroom's chest or the
  # kitchen's cupboard, and how many. The bag holds one of each; a castle
  # doesn't mind. Nothing a gate asks for can be left behind, nor a magic word.
  class StoredItem < ApplicationRecord
    PLACES = { "coffre" => "chateau-chambre", "placard" => "chateau-cuisine" }.freeze
    MOST = 99

    belongs_to :player

    validates :place, inclusion: { in: PLACES.keys }
    validates :item, inclusion: { in: ->(_) { Catalogue.items.keys } }
    validates :count, numericality: { in: 1..MOST }

    def self.storable?(item) = item.present? && item.in?(Era.fetch("dream")) && !item.spell && !item.quest && !Storyboard.gates.key?(item.key)

    # From the bag into +place+: false if it can't be.
    def self.put(player, place, key)
      item = Catalogue.item(key)
      return false unless PLACES.key?(place) && storable?(item)

      transaction do
        kept = lock.find_or_initialize_by(player:, place:, item: key)
        next false if kept.persisted? && kept.count >= MOST
        next false unless player.hand_over(key)

        kept.count += 1 if kept.persisted?
        kept.save!
      end
    end

    # Out of +place+ into the bag: false if it isn't there, or the bag has one.
    def self.take(player, place, key)
      transaction do
        kept = lock.find_by(player:, place:, item: key)
        next false unless kept && player.keep(key)

        kept.count > 1 ? kept.update!(count: kept.count - 1) : kept.destroy!
        true
      end
    end

    # What +place+ holds, for the client.
    def self.wire(player, place) = where(player:, place:).order(:created_at, :id).map { { **Catalogue.item(it.item).as_wire, count: it.count } }
  end
end
