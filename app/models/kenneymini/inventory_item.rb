module Kenneymini
  # Something a Kenney Mini player has kept (see Framework::InventoryItemRecord).
  class InventoryItem < ApplicationRecord
    include Framework::InventoryItemRecord
  end
end
