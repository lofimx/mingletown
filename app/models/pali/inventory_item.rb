module Pali
  # Something a Pali player carries (see Framework::InventoryItemRecord):
  # one of the catalogue's items, never a weapon.
  class InventoryItem < ApplicationRecord
    include Framework::InventoryItemRecord

    def self.kinds = Catalogue.items.keys
  end
end
