require "test_helper"
require "rake"

class MingletownRakeTest < ActiveSupport::TestCase
  setup { Rails.application.load_tasks unless Rake::Task.task_defined?("mingletown:admin") }

  def run_task(name, arg)
    task = Rake::Task[name]
    task.reenable
    capture_io { task.invoke(arg) }
  end

  test "grants admin to a claimed name (any case)" do
    user = User.create!(username: "Root", password: "hunter2hunter2")
    run_task("mingletown:admin", "root")
    assert user.reload.admin?
  end

  test "refuses names without a password" do
    assert_raises(SystemExit) { run_task("mingletown:admin", "Nobody") }
    assert_equal 0, User.count, "no user is created for an unclaimed name"
  end
end
