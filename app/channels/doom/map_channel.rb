module Doom
  # Presence, movement and WebRTC signalling for one Doom map (see Framework::MapChannelActions).
  class MapChannel < ApplicationCable::Channel
    include Framework::MapChannelActions
  end
end
