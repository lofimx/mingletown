require "test_helper"

class UserTest < ActiveSupport::TestCase
  test "claimed names are unique case-insensitively" do
    User.create!(username: "Erin", password: "password1")
    dup = User.new(username: "erin", password: "password2")
    assert_not dup.valid?
  end

  test "finds a claimed name case-insensitively" do
    user = User.create!(username: "Erin", password: "password1")
    assert_equal user, User.claimed("ERIN")
    assert_nil User.claimed("frank")
  end

  test "passwords must be at least 8 characters" do
    assert_not User.new(username: "gina", password: "short").valid?
  end
end
