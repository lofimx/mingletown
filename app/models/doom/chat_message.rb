module Doom
  # One Doom chat message (see Framework::ChatMessageRecord).
  class ChatMessage < ApplicationRecord
    include Framework::ChatMessageRecord
  end
end
