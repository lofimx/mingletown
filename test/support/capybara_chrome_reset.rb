# Capybara 3.40's ChromeDriver#reset! clears storage with
#   Storage.clearDataForOrigin(origin: "*")
# which Chrome 158+ rejects ("* is not a valid URL"), breaking every test's
# teardown and leaking cookies into the next test. Replace that one call with
# explicit cookie and per-origin storage clearing. Always applied (not just on
# error) so it's exercised on older local Chromes too.
#
# Remove once a Capybara release stops sending the "*" origin.
module CapybaraChromeResetFix
  def execute_cdp(cmd, **args)
    return super unless cmd == "Storage.clearDataForOrigin" && args[:origin] == "*"

    super("Storage.clearCookies")
    if args[:storageTypes].to_s.include?("local_storage") && (origin = app_origin)
      super("Storage.clearDataForOrigin", origin: origin, storageTypes: "local_storage")
    end
  end

  private

  def app_origin
    server = Capybara.current_session.server
    server && "http://#{server.host}:#{server.port}"
  end
end

Capybara::Selenium::Driver::ChromeDriver.prepend(CapybaraChromeResetFix)
