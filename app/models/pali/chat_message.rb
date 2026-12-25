module Pali
  # One Pali chat message (see Framework::ChatMessageRecord).
  class ChatMessage < ApplicationRecord
    include Framework::ChatMessageRecord
  end
end
