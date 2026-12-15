require "test_helper"

class NameClaimTest < ActiveSupport::TestCase
  setup do
    @claimed = User.create!(username: "Carol", password: "secret123")
  end

  def check(name, password: nil, claimed: nil, online: false)
    NameClaim.check(username: username(name), password: password, claimed_user: claimed, online_elsewhere: online)
  end

  test "an unclaimed name that nobody is using is free" do
    assert_equal :ok, check("dave")
  end

  test "an unclaimed name is locked while someone else is online with it" do
    assert_equal :name_in_use, check("dave", online: true)
  end

  test "invalid names are rejected" do
    assert_equal :invalid, check("d")
  end

  test "a claimed name needs its password" do
    assert_equal :password_required, check("carol", claimed: @claimed)
    assert_equal :wrong_password, check("carol", password: "nope", claimed: @claimed)
    assert_equal :ok, check("carol", password: "secret123", claimed: @claimed)
  end

  test "the password holder may take over their name even while it is online" do
    assert_equal :ok, check("carol", password: "secret123", claimed: @claimed, online: true)
  end
end
