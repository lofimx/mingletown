module Kenneymini
  # A Kenney Mini click-to-call group's chat thread (see Framework::CallThreadRecord).
  class CallThread < ApplicationRecord
    include Framework::CallThreadRecord
  end
end
