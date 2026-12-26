module Pali
  # A trip on the underground rollercoaster
  # (plans/2026-12-26-6-underground-ride.md): from the station a player
  # boarded at (the map they're still on) to +to_slug+, where they'll stand
  # at arrive_x, arrive_z. One each: leaving the page pauses it, and going
  # to another map ends it (Player#enter).
  #
  # The browser runs the train and reports how far it is (progress, 0 to 1).
  # It's never believed further on than the fastest train could be since the
  # last report, nor further back than before. meal, snack (Catalogue items)
  # and merveille are what this trip has given so far: one of each.
  class Ride < ApplicationRecord
    SECONDS = { "slow" => 300, "normal" => 180, "fast" => 60 }.freeze # a whole trip
    HALFWAY = 0.5 # the merveille's ready
    LEEWAY = 5 # seconds of the fastest train

    belongs_to :player

    validates :speed, inclusion: { in: SECONDS.keys }

    # The ride +player+ is on to +way+ ({"to", "arrive"}: a coaster's, in the map data), new or carried on.
    def self.board(player, way, now: Time.current)
      ride = find_by(player:)
      return ride if ride&.to_slug == way["to"]

      ride&.destroy!
      create!(player:, to_slug: way["to"], arrive_x: way.dig("arrive", "x"), arrive_z: way.dig("arrive", "z"), reported_at: now)
    rescue ActiveRecord::RecordNotUnique
      find_by!(player:)
    end

    # What the browser says: how far, and how you're riding. Anything odd is ignored.
    def report(said, now: Time.current)
      claimed = Float(said["progress"], exception: false)
      self.progress = claimed.clamp(progress, furthest(now)) if claimed&.finite?
      self.speed = said["speed"] if SECONDS.key?(said["speed"])
      %w[ reclined asleep ].each { self[it] = said[it] if [ true, false ].include?(said[it]) }
      update!(reported_at: now)
      self
    end

    def halfway? = progress >= HALFWAY

    def arrive = { "x" => arrive_x, "z" => arrive_z }

    def served?(kind) = self[kind].present?

    def as_wire = { progress:, speed:, reclined:, asleep:, meal: served?("meal"), snack: served?("snack"), merveille: served?("merveille") }

    private

    def furthest(now) = [ progress + ((now - reported_at) + LEEWAY) / SECONDS["fast"], 1.0 ].min
  end
end
