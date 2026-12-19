module Framework
  # When containers open and when they pay (pure). An opened container stays
  # open for OPEN_FOR, for everyone, then closes by itself; each person rolls
  # for treasure in a given container at most once every ROLL_EVERY, so nobody
  # farms coins by standing at a chest.
  module ContainerRules
    OPEN_FOR = 30.seconds
    ROLL_EVERY = 10.minutes

    def self.opens?(opened_at:, now:) = opened_at.nil? || opened_at <= now - OPEN_FOR
    def self.closes_at(opened_at) = opened_at + OPEN_FOR
    def self.may_roll?(rolled_at:, now:) = rolled_at.nil? || rolled_at <= now - ROLL_EVERY
  end
end
