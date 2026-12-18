module Kenneytiny
  # Locks an unclaimed name's Kenney Tiny DMs to one browser (see Framework::DmLockRecord).
  class DmLock < ApplicationRecord
    include Framework::DmLockRecord
  end
end
