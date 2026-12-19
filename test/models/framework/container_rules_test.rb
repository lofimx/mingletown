require "test_helper"

class Framework::ContainerRulesTest < ActiveSupport::TestCase
  Rules = Framework::ContainerRules
  NOW = Time.zone.parse("2026-12-19 12:00:00")

  test "a closed container opens, and stays open for about 30 seconds" do
    assert Rules.opens?(opened_at: nil, now: NOW)
    assert_not Rules.opens?(opened_at: NOW - 29.seconds, now: NOW)
    assert Rules.opens?(opened_at: NOW - 30.seconds, now: NOW)
    assert_equal NOW + 30.seconds, Rules.closes_at(NOW)
  end

  test "each person rolls for treasure in a container at most once every 10 minutes" do
    assert Rules.may_roll?(rolled_at: nil, now: NOW)
    assert_not Rules.may_roll?(rolled_at: NOW - 9.minutes, now: NOW)
    assert Rules.may_roll?(rolled_at: NOW - 10.minutes, now: NOW)
  end
end
