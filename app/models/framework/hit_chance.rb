module Framework
  # How likely an attack is to land (Steven, 2026-12-19: "hit detection leans
  # likelihood toward a more direct hit (~90%) vs indirect hits (lowest 20%)").
  # Reach is a cell and a half, in front of you: within 90 degrees of where
  # you face. A direct hit, square in front within a cell, is 90%; the chance
  # falls with the angle (cosine) and past one cell (to nothing extra at a
  # cell and a half), never below 20% while in reach. Behind you or out of
  # reach: 0. Pure; positions are hashes with "x", "z" (and "facing", in
  # radians, as Movement.facingFor makes it).
  module HitChance
    REACH = 1.5
    FULL_REACH = 1.0
    DIRECT = 0.9
    GLANCING = 0.2

    def self.for(attacker:, target:)
      dx = target["x"].to_f - attacker["x"].to_f
      dz = target["z"].to_f - attacker["z"].to_f
      distance = Math.hypot(dx, dz)
      return 0 if distance > REACH

      facing = attacker["facing"].to_f
      cos = distance.zero? ? 1.0 : ((Math.sin(facing) * dx) + (Math.cos(facing) * dz)) / distance
      return 0 if cos < -1e-9

      near = distance <= FULL_REACH ? 1.0 : (REACH - distance) / (REACH - FULL_REACH)
      GLANCING + ((DIRECT - GLANCING) * cos.clamp(0.0, 1.0) * near)
    end
  end
end
