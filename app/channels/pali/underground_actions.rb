module Pali
  # What the map channel does for the underground rollercoaster, and what
  # comes home from it (plans/2026-12-26-5-merveilles.md to -7-train-food.md):
  #
  #   board  {x, z, at}: at the train → boarded {}: the player's ride
  #       (Pali::Ride) is waiting for them, and its page opens
  #   eat    {item}: something to eat in the bag → ate {item, hearts}: it's
  #       gone, and they have all their hearts
  #   follow {merveille}: one of theirs, or nil → following {merveille}
  module UndergroundActions
    def board(data)
      return unless joined?

      arrive(data)
      return out_of_reach(data) unless reachable(data)&.dig("kind") == "ride"

      way = @map.coaster_at(data["x"], data["z"]) or return
      return unless space.maps.live.exists?(slug: way["to"])

      Ride.board(@player, way)
      transmit({ type: "boarded" })
    end

    def eat(data)
      return unless joined? && @map.era.dream?

      item = Catalogue.item(data["item"])
      return unless item&.eat && @player.hand_over(item.key)

      @player.rest!
      transmit({ type: "ate", item: item.as_wire, hearts: Framework::Health::MAX })
    end

    def follow(data)
      return unless joined?

      kind = data["merveille"]
      return unless kind.nil? || @player.merveilles.exists?(kind:)

      @player.update!(companion: kind)
      transmit({ type: "following", merveille: kind })
    end
  end
end
