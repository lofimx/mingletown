module Doom
  # Locks an unclaimed name's Doom DMs to one browser (see Framework::DmLockRecord).
  class DmLock < ApplicationRecord
    include Framework::DmLockRecord
  end
end
