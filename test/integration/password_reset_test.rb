require "test_helper"

class PasswordResetTest < ActionDispatch::IntegrationTest
  include ActionMailer::TestHelper

  PASSWORD = "hunter2hunter2".freeze

  setup { @bea = User.create!(username: "Bea", password: PASSWORD) }

  def link_in(mail) = mail.text_part.body.to_s[%r{http://www\.example\.com(/\S+)}, 1]

  test "adding an email needs the current password, then a confirmation link" do
    log_in "Bea", password: PASSWORD
    patch email_settings_path, params: { email: "bea@example.com", current_password: "wrong" }
    assert_equal "Current password is wrong.", flash[:alert]
    assert_nil @bea.reload.email

    perform_enqueued_jobs do
      patch email_settings_path, params: { email: " Bea@Example.com ", current_password: PASSWORD }
    end
    assert_equal "bea@example.com", @bea.reload.email
    assert_not @bea.email_verified?
    mail = ActionMailer::Base.deliveries.last
    assert_equal [ "bea@example.com" ], mail.to

    get settings_path
    assert_select "[data-email-status]", /not confirmed yet/
    get link_in(mail)
    assert_redirected_to settings_path
    assert @bea.reload.email_verified?
    follow_redirect!
    assert_select "[data-email-status]", /confirmed\./
  end

  test "names without a password can't add an email" do
    log_in "Pat"
    get settings_path
    assert_select "#mt-email-title + p", /Set a password first/
    patch email_settings_path, params: { email: "pat@example.com", current_password: "" }
    assert_equal "Set a password first.", flash[:alert]
  end

  test "a reset link goes only to a confirmed email, and the reply never says which" do
    replies = [ "Nobody", "Bea" ].map do |name|
      post password_resets_path, params: { username: name }
      flash[:notice].sub(name, "NAME")
    end
    assert_equal 1, replies.uniq.size
    assert_no_enqueued_emails

    @bea.update!(email: "bea@example.com")
    post password_resets_path, params: { username: "Bea" }
    assert_no_enqueued_emails # not confirmed yet

    @bea.verify_email!
    assert_enqueued_emails(1) { post password_resets_path, params: { username: "bea" } }
  end

  test "the reset link sets a new password once, then stops working" do
    @bea.update!(email: "bea@example.com")
    @bea.verify_email!
    perform_enqueued_jobs { post password_resets_path, params: { username: "Bea" } }
    link = link_in(ActionMailer::Base.deliveries.last)
    form = link.delete_suffix("/edit")

    get link
    assert_select "h1", "New password for Bea"
    assert_select "input[autocomplete=new-password]", 2
    patch form, params: { password: "", password_confirmation: "" }
    assert_response :unprocessable_content
    assert_select "[role=alert]", /Choose a new password/
    patch form, params: { password: "brand-new-pass", password_confirmation: "nope" }
    assert_response :unprocessable_content

    patch form, params: { password: "brand-new-pass", password_confirmation: "brand-new-pass" }
    assert_redirected_to root_path
    assert @bea.reload.authenticate("brand-new-pass")
    get link
    assert_redirected_to new_password_reset_path
  end

  test "reset requests are limited per name" do
    RateLimits.store = ActiveSupport::Cache::MemoryStore.new
    (RateLimits::EMAIL_PER_NAME + 1).times { |i| post password_resets_path, params: { username: "Bea" }, headers: { "REMOTE_ADDR" => "10.0.0.#{i}" } }
    assert_equal RateLimits::MESSAGE, flash[:alert]
  ensure
    RateLimits.store = nil
  end
end
