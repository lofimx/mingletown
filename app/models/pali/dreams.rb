# Where falling asleep takes you. From the waking world: into Insomnia,
# where you last were, or its beginning (START). From a dream: back to where
# you fell asleep. A bed with a twin (map_data "twin": {to, arrive}) always
# leads to its twin instead: Champignelles' inn and Chanterelle-sous-Bois'.
# Pure: +maps+ are the open maps by slug.
module Pali::Dreams
  START = "lapin-perdu"

  module_function

  # [map, {x, z}] to wake at, or nil if there's nowhere.
  def waking(bed:, from:, player:, maps:, home:)
    twin = bed["twin"]
    return [ maps[twin["to"]], twin["arrive"] ] if twin && maps[twin["to"]]

    asleep = from.era.dream?
    spot = asleep ? player.waking_spot : player.dream_spot
    map = spot && maps[spot["map"]]
    return [ map, spot.slice("x", "z") ] if map && map.era.dream? != asleep && map.in_bounds?(spot["x"], spot["z"])

    first = asleep ? home : maps[START]
    [ first, first.spawn ] if first
  end
end
