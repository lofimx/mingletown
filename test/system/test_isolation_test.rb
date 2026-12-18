require "application_system_test_case"

# Each test must start logged out, even when the last one ended with a request
# still in flight. Every response refreshes the session cookie, and Chrome keeps
# a Set-Cookie that arrives after the page is gone, so a slow response used to
# log the next test in (doc/bort/plans/2026-12-17-fix-flaky-system-tests.md).
class TestIsolationTest < ApplicationSystemTestCase
  include MingletownSystemHelpers

  test "a response that lands after the reset doesn't log the next test in" do
    log_in_as "Ada"
    assert_selector "h1", text: "Choose a world"

    while_ice_servers_are_slow do |started|
      execute_script("fetch('/api/ice_servers')")
      started.pop(timeout: 5) or flunk "the slow request never reached the server"
      Capybara.reset_sessions!
    end

    visit root_path
    assert_field "Name"
  end

  private
    # Makes GET /api/ice_servers take a while, and signals once it has started.
    def while_ice_servers_are_slow
      started = Thread::Queue.new
      original = CloudflareTurn.method(:ice_servers)
      CloudflareTurn.define_singleton_method(:ice_servers) do
        started << true
        sleep 1.5
        nil
      end
      yield started
    ensure
      CloudflareTurn.define_singleton_method(:ice_servers, original)
    end
end
