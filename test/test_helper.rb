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

    def town
      Kenneymini::SeedMap.seed! unless Kenneymini::Space.exists?(town: true)
      Kenneymini::Space.town
    end

    def plaza = town.maps.find_by!(slug: "plaza")

    def meeting_room = town.maps.find_by!(slug: "meeting-room")

    def claimed(name, password: "hunter2hunter2") = User.create!(username: name, password: password)

    # A new space created by +creator+ (a claimed name, made if needed).
    def make_space(slug, creator: "Owner", template: "chatroom", visibility: "public", access: "members", password: nil)
      user = User.claimed(creator) || claimed(creator)
      space = Kenneymini::SpaceBuilder.create(creator: user, template: template, name: slug.titleize, slug: slug,
        visibility: visibility, access: access, password: password)
      assert space.persisted?, space.errors.full_messages.inspect
      space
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
