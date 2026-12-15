ENV["RAILS_ENV"] ||= "test"
require_relative "../config/environment"
require "rails/test_help"

# Build the frontend once, in the parent process, before parallel workers fork.
# Otherwise several workers render pages at once, each tries to auto-build Vite,
# and all but one fail with "Found another Vite build process". Skipped when the
# build is already fresh.
ViteRuby.commands.build || abort("Vite build failed; see the output above.")

module ActiveSupport
  class TestCase
    parallelize(workers: :number_of_processors)

    fixtures :all

    def username(name) = Username.new(name)

    def plaza
      Kenneymini::SeedMap.seed! unless Kenneymini::Map.exists?(slug: "plaza")
      Kenneymini::Map.find_by!(slug: "plaza")
    end

    def meeting_room
      plaza
      Kenneymini::Map.find_by!(slug: "meeting-room")
    end
  end
end

module LoginHelpers
  def log_in(name, password: nil)
    post session_path, params: { username: name, password: password }.compact
  end
end

class ActionDispatch::IntegrationTest
  include LoginHelpers
end
