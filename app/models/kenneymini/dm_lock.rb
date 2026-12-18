module Kenneymini
  # Locks an unclaimed name's Kenney Mini DMs to one browser (see Framework::DmLockRecord).
  class DmLock < ApplicationRecord
    include Framework::DmLockRecord
  end
end
