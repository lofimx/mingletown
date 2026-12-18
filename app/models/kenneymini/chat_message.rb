module Kenneymini
  # One Kenney Mini chat message (see Framework::ChatMessageRecord).
  class ChatMessage < ApplicationRecord
    include Framework::ChatMessageRecord
  end
end
