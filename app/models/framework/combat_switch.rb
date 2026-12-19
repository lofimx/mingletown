module Framework
  # Your "up for a fight" switch: claimed names only, and once on it stays on
  # for 24 hours, so nobody can start a fight and switch off to escape it
  # (Steven, 2026-12-19). Fights only happen in spaces that allow combat.
  # Pure.
  module CombatSwitch
    LOCK = 24.hours

    def self.locked_until(on_at) = on_at + LOCK

    def self.may_turn_off?(on_at:, now:) = on_at.nil? || now >= locked_until(on_at)
  end
end
