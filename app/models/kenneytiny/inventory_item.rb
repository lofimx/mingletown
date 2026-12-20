module Kenneytiny
  # Something a Kenney Tiny player has kept (see Framework::InventoryItemRecord).
  class InventoryItem < ApplicationRecord
    include Framework::InventoryItemRecord
  end
end
