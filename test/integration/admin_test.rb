require "test_helper"

# Admin pages 404 for everyone else; the log says why.
class AdminTest < ActionDispatch::IntegrationTest
  test "the log says why an admin page was hidden: not claimed, or claimed but not an admin" do
    log_in "Pat"
    assert_includes logged { get admin_path }, "Admin page hidden (404): Pat is logged in but hasn't claimed the name (no password), so can't be an admin"
    assert_response :not_found

    claimed("Ray")
    log_in "Ray", password: "hunter2hunter2"
    assert_includes logged { get pali_admin_speech_path }, "Admin page hidden (404): Ray is logged in and claimed, but isn't an admin"
    assert_response :not_found
  end

  test "a world's admin pages, open to its moderators too, say so" do
    claimed("Ray")
    log_in "Ray", password: "hunter2hunter2"
    assert_includes logged { get kenneymini_admin_spaces_path }, "Ray is logged in and claimed, but isn't an admin or this world's moderator"
    assert_response :not_found
  end

  test "admins come in, and nothing is logged about it" do
    claimed("Ada").update!(admin: true)
    log_in "Ada", password: "hunter2hunter2"
    assert_not_includes logged { get admin_path }, "Admin page hidden"
    assert_response :success
  end

  private

  def logged
    io = StringIO.new
    original = ActionController::Base.logger
    ActionController::Base.logger = ActiveSupport::Logger.new(io)
    yield
    io.string
  ensure
    ActionController::Base.logger = original
  end
end
