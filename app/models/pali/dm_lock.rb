module Pali
  # Locks an unclaimed name's Pali DMs to one browser (see Framework::DmLockRecord).
  class DmLock < ApplicationRecord
    include Framework::DmLockRecord
  end
end
