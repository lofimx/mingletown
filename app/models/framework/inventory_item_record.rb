module Framework
  # One thing a player has kept (a Weapons kind, for now): one of each.
  # Included by each world's InventoryItem (its module_parent defines Player).
  module InventoryItemRecord
    extend ActiveSupport::Concern

    included do
      belongs_to :player, class_name: "#{module_parent}::Player"

      validates :item, inclusion: { in: Weapons::ALL.keys }
    end
  end
end
