# Where a place to meditate can open your eyes: a map object's "travel", a
# list of {to, label, flag, arrive: {x, z}} (a map made before journeys has a
# single hash: one way, with no flag). Pure.
module Pali::Travel
  module_function

  def ways(object)
    travel = object["travel"]
    travel.is_a?(Hash) ? [ travel ] : Array(travel)
  end

  # The way to the map +slug+, if this place has one.
  def to(object, slug) = ways(object).find { it["to"] == slug }

  # What the client may know: where, but not where on it you'd arrive.
  def offered(object) = ways(object).map { { "to" => it["to"], "label" => it["label"], "flag" => it["flag"] } }
end
