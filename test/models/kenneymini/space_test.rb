require "test_helper"

module Kenneymini
  class SpaceTest < ActiveSupport::TestCase
    test "the town holds the seed maps, with Plaza as home, and can't be deleted or made private" do
      assert_equal %w[ meeting-room plaza shop welcome ], town.maps.pluck(:slug).sort
      assert_equal plaza, town.home_map
      assert_raises(ActiveRecord::RecordNotDestroyed) { town.soft_delete! }
      assert_not town.update(visibility: "private")
    end

    test "templates make valid maps, home first, and the creator moderates" do
      SpaceTemplate.all.each do |template|
        template.maps.each do |spec|
          result = MapValidator.call(spec.map_data, destinations: template.maps.to_h { [ it.slug, it.map_data.slice("width", "height") ] })
          assert result.ok?, "#{template.key}/#{spec.slug}: #{result.errors.inspect}"
        end
      end
      office = make_space("acme", template: "office")
      assert_equal %w[ meeting-room plaza shop ], office.maps.pluck(:slug).sort
      assert_equal "plaza", office.home_map.slug
      assert_equal [ "Owner" ], office.moderators.pluck(:username)
      assert_equal %w[ meeting-room shop ], office.home_map.visible_portals.map { it["to"] }, "portals stay inside the space"
    end

    test "map slugs repeat across spaces but not within one" do
      town
      make_space("acme", template: "office")
      assert_equal 2, Map.where(slug: "plaza").count
      assert_not town.maps.new(slug: "plaza", name: "Again", video_mode: "room").valid?
    end

    test "slugs: format, reserved words and taken ones" do
      make_space("acme")
      %w[ acme new admin Bad -x ].each do |slug|
        assert_not Space.new(name: "X", slug: slug).valid?, slug
      end
      assert Space.new(name: "X", slug: "board-games").valid?
    end

    test "each name creates up to #{Space::MAX_PER_CREATOR} live spaces" do
      3.times { make_space("space-#{it}") }
      fourth = SpaceBuilder.create(creator: User.claimed("Owner"), template: "empty", name: "Four", slug: "four", visibility: "public")
      assert_not fourth.persisted?
      assert_match "already have 3 spaces", fourth.errors.full_messages.to_sentence

      Space.find_by!(slug: "space-0").soft_delete!
      assert Space.can_create?(username("Owner"))
    end

    test "a space holds up to #{Space::MAX_MAPS} live maps; the town has no limit" do
      space = make_space("acme", template: "empty")
      9.times { space.maps.create!(slug: "m#{it}", name: "M", map_data: space.home_map.map_data) }
      assert space.maps_full?
      assert_not town.maps_full?
    end

    test "a password space needs a password, and changing it moves the version on" do
      space = make_space("club")
      assert_not space.update(visibility: "private", access: "password")
      space.update!(visibility: "private", access: "password", password: "letmein")
      version = space.password_version
      space.update!(password: "newpass")
      assert_equal version + 1, space.password_version
    end

    test "claimed names keep a password pass until it changes; unclaimed ones rely on the session" do
      space = make_space("club", visibility: "private", access: "password", password: "letmein")
      claimed("Bea")
      bea = username("Bea")
      assert_not space.admit_with_password(bea, "nope")
      assert space.admit_with_password(bea, "letmein")
      assert space.access_for(bea, presence_token: "b").enter

      space.update!(password: "changed")
      assert_not space.access_for(bea, presence_token: "b").enter

      zed = username("Zed")
      assert space.admit_with_password(zed, "changed")
      assert_not space.access_for(zed, presence_token: "z").enter, "no pass stored for unclaimed names"
      assert space.access_for(zed, presence_token: "z", session_passes: { space.id.to_s => space.password_version }).enter
    end

    test "moderators must be claimed; unclaimed members must be online and are bound to that session" do
      space = make_space("club", visibility: "private")
      assert_match "needs a password", space.grant("Zed", "moderator")
      assert_match "isn't online", space.grant("Zed", "member")

      Presence.claim(username("Zed"), token: "zed-1")
      assert_nil space.grant("Zed", "member")
      assert space.access_for(username("Zed"), presence_token: "zed-1").enter
      assert_not space.access_for(username("Zed"), presence_token: "someone-else").enter

      claimed("Bea")
      assert_nil space.grant("bea", "member")
      assert_equal %w[ Bea Zed ], space.members.pluck(:username)
      assert space.access_for(username("Bea"), presence_token: "any").enter
    end

    test "unclaimed entries lapse when the session ends or someone else takes the name" do
      space = make_space("club", visibility: "private")
      Presence.claim(username("Zed"), token: "zed-1")
      Presence.claim(username("Amy"), token: "amy-1")
      space.grant("Zed", "member")
      space.grant("Amy", "member")

      SpaceRole.expire_session!("amy-1")
      Presence.release(username("Zed"), "zed-1")
      Presence.claim(username("Zed"), token: "zed-2")
      SpaceRole.expire_stale!
      assert_empty space.members
    end

    test "the last moderator can't be removed or demoted" do
      space = make_space("club")
      owner = space.moderators.first
      assert_match "last moderator", space.revoke(owner.username_key)
      assert_match "last moderator", space.grant("Owner", "member")

      claimed("Bea")
      assert_nil space.grant("Bea", "moderator")
      assert_nil space.revoke(owner.username_key)
      assert_equal [ "Bea" ], space.moderators.pluck(:username)
    end

    test "world moderators moderate every space; space moderators only their own" do
      space = make_space("club")
      Moderator.grant!(claimed("World"))
      assert space.access_for(username("World"), presence_token: "w").moderate
      assert space.access_for(username("Owner"), presence_token: "o").moderate
      assert_not town.access_for(username("Owner"), presence_token: "o").moderate
    end
  end
end
