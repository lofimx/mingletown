module Kenneymini
  # Presence, movement and WebRTC signalling for one Kenney Mini map (see Framework::MapChannelActions).
  class MapChannel < ApplicationCable::Channel
    include Framework::MapChannelActions
  end
end
