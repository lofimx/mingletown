require "test_helper"
require_relative "support/browser_input"
require_relative "support/mingletown_system_helpers"
require_relative "support/kenneymini_system_helpers"
require_relative "support/kenneytiny_system_helpers"
require_relative "support/doom_system_helpers"
require_relative "support/pali_system_helpers"
require_relative "support/pali_quest_steps"
require_relative "support/axe_helpers"

# Find controls by their accessible name too (e.g. "Call Bob" buttons labelled via aria-label).
Capybara.enable_aria_label = true

# Playwright bounds each action by this too (click, then wait for the navigation
# it starts; wait for an element to be stable). Pages that render WebGL on the CPU
# take longer than Capybara's default 2 s, and CI's cores are slower than a dev
# machine's (5 s still timed out there). Passing assertions don't wait for it.
Capybara.default_max_wait_time = 10

class ApplicationSystemTestCase < ActionDispatch::SystemTestCase
  include BrowserInput

  # A socket of the last test's can still be at work once its transaction has
  # been rolled back, and what it saves then stays in this worker's database.
  # A lock on a name's direct messages would keep them from every later test
  # that uses that name ("Alice"), and a presence could refuse its login.
  setup do
    [ Kenneymini, Kenneytiny, Doom, Pali ].each { it::DmLock.delete_all }
    Presence.delete_all
  end

  # The status of a GET made with this browser's cookies. For bare error
  # responses (head :not_found), which Chromium won't navigate to.
  def http_status(path)
    url = "#{Capybara.current_session.server.base_url}#{path}"
    page.driver.with_playwright_page { it.request.get(url).status }
  end

  # Each worker runs headless Chromium rendering WebGL on the CPU (SwiftShader),
  # and multi-player tests open several browsers. One worker per core starves
  # them: saves stall at "Saving…", clicks time out waiting for the page. So one
  # worker per two cores, at most 4: CI's 4-core runner gets 2 (4 failed there,
  # under Selenium too), a dev machine 4 (8 was no faster, and flaky).
  # PARALLEL_WORKERS still overrides. This replaces the per-core default for the
  # whole run, so `bin/rails test:all` uses it too.
  parallelize(workers: (Concurrent.processor_count / 2).clamp(1, 4))

  # Playwright's pinned Chromium (npm "playwright", installed with
  # `npx playwright install chromium`). Every test, and every using_session,
  # gets a fresh browser context, which is thrown away on reset: no cookie or
  # storage can carry over to the next test, however late a response lands.
  #
  # channel "chromium" is the full browser in new headless mode. Playwright's
  # default, chrome-headless-shell, rendered the editor at a third of the frame
  # rate, too slow for Playwright's "element is stable" check.
  #
  # SwiftShader gives Three.js WebGL without a GPU; Chromium's fake devices give
  # two fake cameras and a microphone, with the permission prompt auto-accepted.
  driven_by :playwright, screen_size: [ 1280, 800 ], options: {
    browser_type: :chromium,
    channel: "chromium",
    playwright_cli_executable_path: Rails.root.join("node_modules/.bin/playwright").to_s, # not `npx playwright`, per session
    headless: true,
    permissions: %w[camera microphone],
    args: %w[
      --enable-unsafe-swiftshader
      --use-angle=swiftshader
      --ignore-gpu-blocklist
      --use-fake-device-for-media-stream=device-count=2
      --use-fake-ui-for-media-stream
      --autoplay-policy=no-user-gesture-required
    ]
  }
end
