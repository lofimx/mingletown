require "test_helper"
require_relative "support/capybara_chrome_reset"

class ApplicationSystemTestCase < ActionDispatch::SystemTestCase
  # Headless Chrome with SwiftShader so Three.js gets WebGL without a GPU.
  driven_by :selenium, using: :headless_chrome, screen_size: [ 1280, 800 ] do |options|
    options.add_argument("--enable-unsafe-swiftshader")
    options.add_argument("--use-angle=swiftshader")
    options.add_argument("--ignore-gpu-blocklist")
  end
end
