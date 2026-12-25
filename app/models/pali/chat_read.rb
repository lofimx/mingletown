module Pali
  # How far a name has read in a Pali chat room (see Framework::ChatReadRecord).
  class ChatRead < ApplicationRecord
    include Framework::ChatReadRecord
  end
end
