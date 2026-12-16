require "test_helper"

module Kenneymini
  class SpaceAccessTest < ActiveSupport::TestCase
    def decide(visibility: "public", access: "members", deleted: false, role: nil, world_moderator: false, pass: false)
      SpaceAccess.decide(visibility: visibility, access: access, deleted: deleted, role: role,
        world_moderator: world_moderator, pass: pass)
    end

    test "public and unlisted spaces let everyone in; only moderators moderate" do
      %w[ public unlisted ].each do |visibility|
        assert decide(visibility: visibility).enter
        assert_not decide(visibility: visibility).moderate
        assert_not decide(visibility: visibility, role: "member").moderate
        assert decide(visibility: visibility, role: "moderator").moderate
      end
    end

    test "members-only private spaces let in members and moderators of both kinds" do
      outsider = decide(visibility: "private")
      assert_equal [ false, "members_only" ], [ outsider.enter, outsider.reason ]
      assert decide(visibility: "private", role: "member").enter
      assert decide(visibility: "private", role: "moderator").enter
      assert decide(visibility: "private", world_moderator: true).enter
      assert_not decide(visibility: "private", pass: true).enter, "a stale password pass doesn't count"
    end

    test "password spaces let in pass holders, members and moderators" do
      outsider = decide(visibility: "private", access: "password")
      assert_equal [ false, "password" ], [ outsider.enter, outsider.reason ]
      assert decide(visibility: "private", access: "password", pass: true).enter
      assert decide(visibility: "private", access: "password", role: "member").enter
      assert decide(visibility: "private", access: "password", world_moderator: true).enter
    end

    test "world moderators moderate every space" do
      assert decide(world_moderator: true).moderate
      assert decide(visibility: "private", world_moderator: true).moderate
    end

    test "deleted spaces are closed, but their moderators can still restore them" do
      closed = decide(deleted: true, role: "moderator")
      assert_equal [ false, "closed", true ], [ closed.enter, closed.reason, closed.moderate ]
      assert_not decide(deleted: true).moderate
    end
  end
end
