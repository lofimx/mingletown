module Framework
  # Hearts in a fight: five, one lost per hit, all back after ten seconds
  # without being hit. At none you're knocked out (back to the map's spawn
  # with full hearts; coins are never lost). One attack a second. Pure.
  module Health
    MAX = 5
    REFILL_AFTER = 10.seconds
    ATTACK_EVERY = 1.second

    # Hearts right now, given those stored at the last hit.
    def self.now(hearts:, last_hit_at:, now:)
      last_hit_at.nil? || now - last_hit_at >= REFILL_AFTER ? MAX : hearts
    end

    def self.after_hit(hearts:, last_hit_at:, now:) = [ self.now(hearts: hearts, last_hit_at: last_hit_at, now: now) - 1, 0 ].max

    def self.may_attack?(last_attack_at:, now:) = last_attack_at.nil? || now - last_attack_at >= ATTACK_EVERY
  end
end
