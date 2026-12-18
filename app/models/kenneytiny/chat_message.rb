module Kenneytiny
  # One Kenney Tiny chat message (see Framework::ChatMessageRecord).
  class ChatMessage < ApplicationRecord
    include Framework::ChatMessageRecord
  end
end
