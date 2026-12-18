require "test_helper"

class Framework::ChatAccessTest < ActiveSupport::TestCase
  Room = Framework::ChatRoom
  TOKEN = "0b6f8e2a-1c3d-4e5f-8a9b-0c1d2e3f4a5b".freeze

  # Stand-ins for a world's CallThread and DmLock records (see Framework::CallThreadRecord, DmLockRecord).
  FakeThread = Struct.new(:participants) do
    def participant?(username) = participants.any? { Username.key_for(it) == username.key }
  end
  Lock = Struct.new(:secret) do
    def held_by?(secret) = secret == self.secret
  end

  def decide(room, reader: "alice", **context)
    Framework::ChatAccess.decide(reader: username(reader), room: room, space_id: 7, map_id: 12, **context)
  end

  test "everyone in a space can use its room, but not another space's" do
    assert decide(Room.space(7)).write
    assert_not decide(Room.space(8)).read
  end

  test "map rooms are for the map you're on" do
    assert decide(Room.map(12)).write
    assert_not decide(Room.map(13)).read
  end

  test "call threads: participants post while in the call, then read the archive; others see nothing" do
    thread = FakeThread.new([ "Alice", "Bob" ])
    assert decide(Room.call(TOKEN), call_thread: thread, call_token: TOKEN).write
    archived = decide(Room.call(TOKEN), call_thread: thread, call_token: nil)
    assert archived.read
    assert_not archived.write
    assert_not decide(Room.call(TOKEN), reader: "carol", call_thread: thread).read
  end

  test "DMs are only for their two participants" do
    assert_not decide(Room.dm("bob", "carol")).read
  end

  test "an unclaimed name's DMs belong to the browser holding the lock" do
    lock = Lock.new("mine")
    assert decide(Room.dm("alice", "bob"), dm_lock: lock, browser_secret: "mine").write
    denied = decide(Room.dm("alice", "bob"), dm_lock: lock, browser_secret: "someone-else")
    assert_not denied.read
    assert_equal "locked", denied.reason
  end

  test "a claimed name sees only DMs since the claim if this browser doesn't hold the lock" do
    user = User.new(created_at: Time.zone.parse("2026-12-15 10:00"))
    lock = Lock.new("old-browser")
    elsewhere = decide(Room.dm("alice", "bob"), claimed_user: user, dm_lock: lock, browser_secret: "new-browser")
    assert elsewhere.write
    assert_equal user.created_at, elsewhere.since
    assert_nil decide(Room.dm("alice", "bob"), claimed_user: user, dm_lock: lock, browser_secret: "old-browser").since
  end
end
