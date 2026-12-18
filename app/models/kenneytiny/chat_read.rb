module Kenneytiny
  # How far a name has read in a Kenney Tiny chat room (see Framework::ChatReadRecord).
  class ChatRead < ApplicationRecord
    include Framework::ChatReadRecord
  end
end
