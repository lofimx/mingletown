ENV["RAILS_ENV"] ||= "test"
require_relative "../config/environment"
require "rails/test_help"

module ActiveSupport
  class TestCase
    parallelize(workers: :number_of_processors)

    fixtures :all

    def username(name) = Username.new(name)

    def plaza
      Kenneymini::Map.find_or_create_by!(slug: "plaza") do |m|
        m.name = "Plaza"
        m.map_data = Kenneymini::SeedMap.plaza
      end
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
