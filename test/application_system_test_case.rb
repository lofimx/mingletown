require "test_helper"
require_relative "support/capybara_chrome_reset"
require_relative "support/capybara_chrome_detached_node"
require_relative "support/kenneymini_system_helpers"
require_relative "support/axe_helpers"

# Find controls by their accessible name too (e.g. "Call Bob" buttons labelled via aria-label).
Capybara.enable_aria_label = true

class ApplicationSystemTestCase < ActionDispatch::SystemTestCase
  # Headless Chrome with SwiftShader so Three.js gets WebGL without a GPU, and
  # fake media devices (two fake cameras) with permission prompts auto-accepted.
  driven_by :selenium, using: :headless_chrome, screen_size: [ 1280, 800 ] do |options|
    options.add_argument("--enable-unsafe-swiftshader")
    options.add_argument("--use-angle=swiftshader")
    options.add_argument("--ignore-gpu-blocklist")
    options.add_argument("--use-fake-device-for-media-stream=device-count=2")
    options.add_argument("--use-fake-ui-for-media-stream")
    options.add_argument("--autoplay-policy=no-user-gesture-required")
  end
end
