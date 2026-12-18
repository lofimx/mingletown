module Kenneymini
  # Kenney Mini chat: the space, the current map, DMs and call threads (see Framework::ChatChannelActions).
  class ChatChannel < ApplicationCable::Channel
    include Framework::ChatChannelActions
  end
end
