module Framework
  # How likely an attack is to land (Steven, 2026-12-19: "hit detection leans
  # likelihood toward a more direct hit (~90%) vs indirect hits (lowest 20%)").
  # Reach is a cell and a half, in front of you: within 90 degrees of where
  # you face. A direct hit, square in front within a cell, is 90%; the chance
  # falls with the angle (cosine) and past one cell (to nothing extra at a
  # cell and a half), never below 20% while in reach. Behind you or out of
  # reach: 0. A weapon (Weapons) adds its to_hit to the chance, up to 98%
  # (never certain), and its reach to both distances. Pure; positions are
  # hashes with "x", "z" (and "facing", in radians, as Movement.facingFor
  # makes it).
  module HitChance
    REACH = 1.5
    FULL_REACH = 1.0
    DIRECT = 0.9
    GLANCING = 0.2
    MOST = 0.98

    def self.for(attacker:, target:, weapon: nil)
      extra = weapon&.reach.to_f
      dx = target["x"].to_f - attacker["x"].to_f
      dz = target["z"].to_f - attacker["z"].to_f
      distance = Math.hypot(dx, dz)
      return 0 if distance > REACH + extra

      facing = attacker["facing"].to_f
      cos = distance.zero? ? 1.0 : ((Math.sin(facing) * dx) + (Math.cos(facing) * dz)) / distance
      return 0 if cos < -1e-9

      near = distance <= FULL_REACH + extra ? 1.0 : (REACH + extra - distance) / (REACH - FULL_REACH)
      [ GLANCING + weapon&.to_hit.to_f + ((DIRECT - GLANCING) * cos.clamp(0.0, 1.0) * near), MOST ].min
    end
  end
end
