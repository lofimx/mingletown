require "test_helper"

class UserEmailTest < ActiveSupport::TestCase
  def bea = @bea ||= User.create!(username: "Bea", password: "hunter2hunter2")

  test "email is optional, normalised, and checked" do
    assert_nil bea.email
    bea.update!(email: "  Bea@Example.COM ")
    assert_equal "bea@example.com", bea.email
    assert_not bea.update(email: "not an email")
    bea.update!(email: "")
    assert_nil bea.reload.email
  end

  test "changing the email clears its verification, and old links stop working" do
    bea.update!(email: "bea@example.com")
    token = bea.generate_token_for(:email_verification)
    assert_equal bea, User.find_by_token_for(:email_verification, token)
    bea.verify_email!
    assert bea.email_verified?

    bea.update!(email: "new@example.com")
    assert_not bea.email_verified?
    assert_nil User.find_by_token_for(:email_verification, token)
  end

  test "reset links stop working once the password changes" do
    token = bea.password_reset_token
    assert_equal bea, User.find_by_password_reset_token(token)
    bea.update!(password: "another-password")
    assert_nil User.find_by_password_reset_token(token)
  end

  test "only a verified email can receive resets" do
    bea.update!(email: "bea@example.com")
    assert_nil bea.reset_email
    bea.verify_email!
    assert_equal "bea@example.com", bea.reset_email
  end
end
