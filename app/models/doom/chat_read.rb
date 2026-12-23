module Doom
  # How far a name has read in a Doom chat room (see Framework::ChatReadRecord).
  class ChatRead < ApplicationRecord
    include Framework::ChatReadRecord
  end
end
