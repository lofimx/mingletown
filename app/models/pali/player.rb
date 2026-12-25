module Pali
  # A name's Pali profile (see Framework::PlayerRecord): its character and
  # where it is; the words it has met (vocab), the quests it's on and what
  # it carries (its bag: Catalogue items, oldest first).
  class Player < ApplicationRecord
    include Framework::PlayerRecord

    # Who cloud calls made for them are counted under.
    def cloud_account(service) = CloudUsage::Account.new(service:, username_key:)

    has_many :conversations, dependent: :destroy
    has_many :vocab, class_name: "Pali::Vocab", dependent: :delete_all
    has_many :quest_states, dependent: :delete_all
  has_many :hearings, class_name: "Pali::Hearing", dependent: :delete_all

    def bag = inventory_items.order(:created_at, :id).pluck(:item).select { Catalogue.item(it) }

    def carries?(item) = inventory_items.exists?(item:)

    # Puts an item in the bag: false if it's already there.
    def keep(item)
      inventory_items.create!(item:)
      true
    rescue ActiveRecord::RecordNotUnique
      false
    end

    # Takes an item out of the bag: false if it wasn't there.
    def hand_over(item) = inventory_items.where(item:).delete_all.positive?
  end
end
