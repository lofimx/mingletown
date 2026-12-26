module Pali
  # A name's Pali profile (see Framework::PlayerRecord): its character and
  # where it is; the words it has met (vocab), the quests it's on and what
  # it carries (its bag: Catalogue items, oldest first). It also remembers
  # where it was in the waking world and in the dream realm (waking_spot,
  # dream_spot: {map, x, z}), noted as it crosses from one to the other
  # (Pali::Dreams), and the last village it reached there (refuge: a slug);
  # the ride it's on (Pali::Ride), the merveilles it has, and the one that
  # follows it (companion: a Pali::Merveille key).
  class Player < ApplicationRecord
    include Framework::PlayerRecord

    # Who cloud calls made for them are counted under.
    def cloud_account(service) = CloudUsage::Account.new(service:, username_key:)

    has_many :conversations, dependent: :destroy
    has_many :vocab, class_name: "Pali::Vocab", dependent: :delete_all
    has_many :quest_states, dependent: :delete_all
    has_many :deeds, dependent: :delete_all
    has_many :merveilles, class_name: "Pali::OwnedMerveille", dependent: :delete_all
    has_one :ride, dependent: :delete
    has_many :hearings, class_name: "Pali::Hearing", dependent: :delete_all

    # What it carries, as catalogue keys: with an +era+, only what's there in
    # that era (dream things stay in the dream, and waking ones out of it).
    def bag(era = nil)
      items = inventory_items.order(:created_at, :id).pluck(:item).filter_map { Catalogue.item(it) }
      items.select { era.nil? || it.in?(era) }.map(&:key)
    end

    def carries_all?(items) = (items - inventory_items.where(item: items).pluck(:item)).empty?

    # Whether something with this catalogue +use+ is in reach of where it stands.
    def near_use?(use)
      return false unless map && x

      map.map_data.fetch("objects", []).any? do |o|
        Catalogue.model(o["model"])&.use == use && Framework::Reach.within?({ "x" => x, "z" => z }, o["x"], o["z"])
      end
    end

    # Pays +coins+, if it has that many: false if not, and nothing's paid.
    def pay(coins)
      return true if coins.zero?

      paid = self.class.where(id:).where(coins: coins..).update_all([ "coins = coins - ?", coins ]) == 1
      self.coins -= coins if paid
      paid
    end

    # All its hearts back.
    def rest! = update_columns(hearts: Framework::Health::MAX, last_hit_at: nil)

    # Going to another map ends a ride.
    def enter(target, at: nil)
      ride&.destroy! if map_id != target.id
      left = map if map && map.era.dream? != target.era.dream?
      spot = { "map" => left.slug, "x" => x, "z" => z } if left && x
      super
      update!((left.era.dream? ? :dream_spot : :waking_spot) => spot) if spot
      update!(refuge: target.refuge) if target.refuge && refuge != target.refuge
    end

    def carries?(item) = inventory_items.exists?(item:)

    # Puts an item in the bag: false if it's already there.
    def keep(item)
      transaction(requires_new: true) { inventory_items.create!(item:) } # (it may be asked within one)
      true
    rescue ActiveRecord::RecordNotUnique
      false
    end

    # Takes an item out of the bag: false if it wasn't there.
    def hand_over(item) = inventory_items.where(item:).delete_all.positive?
  end
end
