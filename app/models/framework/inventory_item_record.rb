module Framework
  # One thing a player has kept: one of each. Weapons (Framework::Weapons)
  # unless the world's InventoryItem names its own kinds (self.kinds).
  # Included by each world's InventoryItem (its module_parent defines Player).
  module InventoryItemRecord
    extend ActiveSupport::Concern

    included do
      belongs_to :player, class_name: "#{module_parent}::Player"

      validates :item, inclusion: { in: ->(record) { record.class.kinds } }
    end

    class_methods do
      def kinds = Weapons::ALL.keys
    end
  end
end
