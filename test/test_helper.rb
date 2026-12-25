ENV["RAILS_ENV"] ||= "test"
require_relative "../config/environment"
require "rails/test_help"
require_relative "support/shop_layout_assertions"
require_relative "support/fake_open_router"
require_relative "support/scripted_llm"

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

    # Kenney Tiny's own space and its seed maps.
    def tiny_town
      Kenneytiny::SeedMap.seed! unless Kenneytiny::Space.exists?(town: true)
      Kenneytiny::Space.town
    end

    def town_square = tiny_town.maps.find_by!(slug: "town-square")

    def dungeon = tiny_town.maps.find_by!(slug: "dungeon")

    # Doom's own space (the Doom Office) and its maps.
    def doom_office
      Doom::SeedMap.seed! unless Doom::Space.exists?(town: true)
      Doom::Space.town
    end

    def lobby = doom_office.maps.find_by!(slug: "lobby")

    def open_plan = doom_office.maps.find_by!(slug: "open-plan")

    # Pali's own space and its three maps (two eras).
    def pali_space
      Pali::SeedMap.seed! unless Pali::Space.exists?(town: true)
      Pali::Space.town
    end

    def pali_map(slug) = pali_space.maps.find_by!(slug: slug)

    def claimed(name, password: "hunter2hunter2") = User.create!(username: name, password: password)

    # A new space created by +creator+ (a claimed name, made if needed), in +world+.
    def make_space(slug, creator: "Owner", template: "chatroom", visibility: "public", access: "members", password: nil, world: Kenneymini)
      user = User.claimed(creator) || claimed(creator)
      space = world::SpaceBuilder.create(creator: user, template: template, name: slug.titleize, slug: slug,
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
