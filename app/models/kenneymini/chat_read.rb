module Kenneymini
  # How far a name has read in a Kenney Mini chat room (see Framework::ChatReadRecord).
  class ChatRead < ApplicationRecord
    include Framework::ChatReadRecord
  end
end
