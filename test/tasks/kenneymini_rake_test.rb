require "test_helper"
require "rake"

class KenneyminiRakeTest < ActiveSupport::TestCase
  setup do
    Rails.application.load_tasks unless Rake::Task.task_defined?("kenneymini:moderator")
    @user = User.create!(username: "Mod", password: "hunter2hunter2")
  end

  def run_task(name, arg)
    task = Rake::Task[name]
    task.reenable
    capture_io { task.invoke(arg) }
  end

  test "grants and revokes moderator for a claimed name" do
    run_task("kenneymini:moderator", "mod")
    assert Kenneymini::Moderator.for?(@user)
    run_task("kenneymini:unmoderator", "MOD")
    assert_not Kenneymini::Moderator.for?(@user)
  end

  test "refuses unclaimed names" do
    assert_raises(SystemExit) { run_task("kenneymini:moderator", "Nobody") }
    assert_equal 0, Kenneymini::Moderator.count
  end
end
