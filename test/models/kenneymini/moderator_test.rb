require "test_helper"

class Kenneymini::ModeratorTest < ActiveSupport::TestCase
  setup { @user = User.create!(username: "Mod", password: "hunter2hunter2") }

  test "only granted claimed names are moderators" do
    assert_not Kenneymini::Moderator.for?(@user)
    assert_not Kenneymini::Moderator.for?(nil), "unclaimed names (no User) can't moderate"

    Kenneymini::Moderator.grant!(@user)
    assert Kenneymini::Moderator.for?(@user)
    Kenneymini::Moderator.grant!(@user) # idempotent
    assert_equal 1, Kenneymini::Moderator.count

    Kenneymini::Moderator.revoke!(@user)
    assert_not Kenneymini::Moderator.for?(@user)
  end

  test "being an admin doesn't make you a moderator" do
    @user.update!(admin: true)
    assert_not Kenneymini::Moderator.for?(@user)
  end
end
