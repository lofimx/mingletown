require "test_helper"

class Framework::CombatTest < ActiveSupport::TestCase
  EAST = Math::PI / 2 # facing +x (Movement.facingFor: atan2(dx, dz))
  NORTH = Math::PI    # facing -z

  def chance(target, facing: EAST, from: [ 5, 5 ]) =
    Framework::HitChance.for(attacker: { "x" => from[0], "z" => from[1], "facing" => facing }, target: { "x" => target[0], "z" => target[1] })

  test "a direct hit from next to someone you face: 90%" do
    assert_in_delta 0.9, chance([ 6, 5 ])
    assert_in_delta 0.9, chance([ 5.5, 5 ]), 0.001, "closer is no better than next to"
    assert_in_delta 0.9, chance([ 5, 5 ]), 0.001, "on top of them"
  end

  test "glancing blows: off to the side or at arm's length, down to 20%" do
    assert_in_delta 0.2, chance([ 5, 4 ]), 0.001, "beside you (90 degrees off)"
    assert_in_delta 0.2 + 0.7 * Math.cos(Math::PI / 4), chance([ 6, 4 ], from: [ 5.3, 4.7 ]), 0.01, "45 degrees off, within a cell"
    assert_in_delta 0.2, chance([ 6.5, 5 ]), 0.001, "at the edge of reach"
    assert_in_delta 0.55, chance([ 6.25, 5 ]), 0.001, "halfway out: half the bonus"
  end

  test "behind you or out of reach: no chance" do
    assert_equal 0, chance([ 4, 5 ])
    assert_equal 0, chance([ 6.6, 5 ])
    assert_equal 0, chance([ 5, 3 ], facing: NORTH)
  end

  test "a weapon adds to the chance, never past 98%, and reaches further" do
    sword = Framework::Weapons.get("sword") # +15%, +1/4 cell
    spear = Framework::Weapons.get("spear") # +5%, +1 cell
    with = ->(target, weapon) { Framework::HitChance.for(attacker: { "x" => 5, "z" => 5, "facing" => EAST }, target: { "x" => target[0], "z" => target[1] }, weapon: weapon) }
    assert_in_delta 0.98, with.([ 6, 5 ], sword), 0.001, "a direct hit: capped"
    assert_in_delta 0.35, with.([ 5, 4 ], sword), 0.001, "a glancing blow, better by the bonus"
    assert_in_delta 0.95, with.([ 7, 5 ], spear), 0.001, "two cells off with a spear: still full strength"
    assert_in_delta 0.25, with.([ 7.5, 5 ], spear), 0.001, "the spear's edge of reach"
    assert_equal 0, with.([ 6.8, 5 ], sword), "past a sword's reach"
    assert_in_delta 0.9, with.([ 6, 5 ], nil), 0.001, "bare hands: as before"
  end

  test "health: five hearts, one lost per hit, full again after 10 seconds without a hit" do
    now = Time.zone.parse("2026-12-19 12:00:00")
    assert_equal 5, Framework::Health::MAX
    assert_equal 5, Framework::Health.now(hearts: 2, last_hit_at: nil, now: now)
    assert_equal 2, Framework::Health.now(hearts: 2, last_hit_at: now - 9.seconds, now: now)
    assert_equal 5, Framework::Health.now(hearts: 2, last_hit_at: now - 10.seconds, now: now)
    assert_equal 4, Framework::Health.after_hit(hearts: 5, last_hit_at: nil, now: now)
    assert_equal 4, Framework::Health.after_hit(hearts: 1, last_hit_at: now - 11.seconds, now: now), "refilled first"
    assert_equal 0, Framework::Health.after_hit(hearts: 1, last_hit_at: now - 1.second, now: now)
  end

  test "attacks: one a second" do
    now = Time.current
    assert Framework::Health.may_attack?(last_attack_at: nil, now: now)
    assert_not Framework::Health.may_attack?(last_attack_at: now - 0.5.seconds, now: now)
    assert Framework::Health.may_attack?(last_attack_at: now - 1.second, now: now)
  end

  test "the combat switch stays on for 24 hours once turned on" do
    on = Time.zone.parse("2026-12-19 12:00:00")
    assert Framework::CombatSwitch.may_turn_off?(on_at: nil, now: on)
    assert_not Framework::CombatSwitch.may_turn_off?(on_at: on, now: on + 23.hours)
    assert Framework::CombatSwitch.may_turn_off?(on_at: on, now: on + 24.hours)
    assert_equal on + 24.hours, Framework::CombatSwitch.locked_until(on)
  end
end
