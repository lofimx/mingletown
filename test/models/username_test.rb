require "test_helper"

class UsernameTest < ActiveSupport::TestCase
  test "keys are case-insensitive and whitespace is stripped" do
    assert_equal "alice", Username.new("  Alice ").key
    assert_equal Username.new("ALICE"), Username.new("alice")
  end

  test "validates format" do
    assert Username.new("bob_42").valid?
    assert_not Username.new("b").valid?
    assert_not Username.new("bob smith").valid?
    assert_not Username.new("x" * 21).valid?
  end
end
