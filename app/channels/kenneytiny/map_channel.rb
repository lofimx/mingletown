module Kenneytiny
  # Presence, movement and WebRTC signalling for one Kenney Tiny map (see Framework::MapChannelActions).
  class MapChannel < ApplicationCable::Channel
    include Framework::MapChannelActions
  end
end
