module Kenneymini
  # Presence and movement for one Kenney Mini map.
  #
  # Server -> client messages:
  #   roster         {players: [...]}        (to the subscriber only)
  #   player_joined  {player}
  #   player_left    {username}
  #   player_moved   {username, x, z, facing}
  #   evicted        {}                      (your name was taken over)
  class MapChannel < ApplicationCable::Channel
    def subscribed
      @map = Map.find_by(id: params[:map_id])
      return reject unless @map

      @player = Player.for(username)
      @player.enter(@map)
      Presence.locate(username, presence_token, world: WORLD, location: @map.location)

      stream_from @map.stream
      transmit({ type: "roster", players: Roster.for(@map) })
      broadcast(type: "player_joined", player: @player.as_wire)
      logger.info "[Kenneymini::MapChannel] #{username} joined #{@map.location}"
    end

    def unsubscribed
      return unless @map

      Presence.locate(username, presence_token, world: nil, location: nil)
      broadcast(type: "player_left", username: @player.username)
      logger.info "[Kenneymini::MapChannel] #{username} left #{@map.location}"
    end

    def move(data)
      x = Float(data["x"], exception: false)
      z = Float(data["z"], exception: false)
      facing = Float(data["facing"], exception: false) || 0.0
      return unless x && z && @map.in_bounds?(x, z)

      @player.move_to(x: x, z: z, facing: facing)
      broadcast(type: "player_moved", username: @player.username, x: x, z: z, facing: facing)
    end

    def heartbeat
      return if Presence.heartbeat(username, presence_token)

      transmit({ type: "evicted" })
      stop_all_streams
    end

    private

    def broadcast(message) = ActionCable.server.broadcast(@map.stream, message)
  end
end
