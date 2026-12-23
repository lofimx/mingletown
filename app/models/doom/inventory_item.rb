module Doom
  # Something a Doom player has kept (see Framework::InventoryItemRecord).
  class InventoryItem < ApplicationRecord
    include Framework::InventoryItemRecord
  end
end
