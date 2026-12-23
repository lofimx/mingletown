require "test_helper"

# Reading signs and leaving notes on dynamic ones, over the map channel
# (Framework::MapChannelActions, Framework::SignNotes). Shared by the worlds.
class Kenneytiny::SignsTest < ActionCable::Channel::TestCase
  tests Kenneytiny::MapChannel

  setup do
    @space = make_space("notice-board", creator: "Owner", template: "empty", world: Kenneytiny)
    @map = @space.home_map
    data = @map.map_data.deep_dup
    data["objects"] += [
      { "tile" => "town:83", "x" => 2, "z" => 3, "blocks" => true, "layer" => "standing", "sign" => { "text" => "Leave a note!", "dynamic" => true } },
      { "tile" => "town:83", "x" => 4, "z" => 3, "blocks" => true, "layer" => "standing", "sign" => { "text" => "Keep off the grass" } },
      { "tile" => "town:83", "x" => 6, "z" => 3, "blocks" => true, "layer" => "standing",
        "sign" => { "text" => "Elsewhere:", "link" => { "label" => "Choose a world", "path" => "/worlds" } } }
    ]
    @map.update!(map_data: data)
    RateLimits.store = ActiveSupport::Cache::MemoryStore.new
  end

  teardown { RateLimits.store = nil }

  def join(name, at:, claimed: true)
    claimed(name) if claimed && !User.claimed(name)
    user = username(name)
    Presence.claim(user, token: "t-#{name}")
    Kenneytiny::Player.for(user).update!(character: "wizard")
    stub_connection username: user, presence_token: "t-#{name}"
    subscribe map_id: @map.id
    perform :move, x: at[0], z: at[1], facing: 0
  end

  def last(type) = transmissions.reverse.find { it["type"] == type }

  test "reading a static sign: its text, and nobody writes on it" do
    join "Rae", at: [ 4, 2 ]
    perform :use, x: 4, z: 3
    sign = last("sign")
    assert_equal [ "Signpost", "Keep off the grass", false, nil, false ], sign.values_at("name", "text", "dynamic", "note", "can_write")
    assert_no_broadcasts(@map.stream) { perform :write_sign, x: 4, z: 3, text: "graffiti" }
    assert_nil sign["link"]
  end

  test "a sign's link comes with it" do
    join "Rae", at: [ 6, 2 ]
    perform :use, x: 6, z: 3
    assert_equal({ "label" => "Choose a world", "path" => "/worlds" }, last("sign")["link"])
  end

  test "a note carries where it was written from, so a move still on its way doesn't put the sign out of reach" do
    join "Rae", at: [ 9, 9 ]
    perform :write_sign, x: 2, z: 3, text: "Here", at: { "x" => 2, "z" => 2, "facing" => 0 } # as JSON arrives
    assert_equal "Here", Kenneytiny::SignNote.last&.text
  end

  test "a claimed name leaves a note on a dynamic sign; everyone on the map sees it" do
    join "Rae", at: [ 2, 2 ]
    perform :use, x: 2, z: 3
    assert_equal [ true, nil, true, false ], last("sign").values_at("dynamic", "note", "can_write", "can_moderate")

    perform :write_sign, x: 2, z: 3, text: "  Lunch at noon?  "
    note = Kenneytiny::SignNote.last
    assert_equal [ "Lunch at noon?", "Rae", "rae" ], [ note.text, note.author, note.author_key ]
    perform :use, x: 2, z: 3
    assert_equal "Lunch at noon?", last("sign").dig("note", "text")
  end

  test "the note is broadcast to the map" do
    join "Rae", at: [ 2, 2 ]
    assert_broadcasts(@map.stream, 1) { perform :write_sign, x: 2, z: 3, text: "Hi" }
  end

  test "unclaimed names, people out of reach, and empty or long notes can't write" do
    join "Zed", at: [ 2, 2 ], claimed: false
    perform :use, x: 2, z: 3
    assert_equal false, last("sign")["can_write"]
    assert_no_broadcasts(@map.stream) { perform :write_sign, x: 2, z: 3, text: "hi" }

    join "Rae", at: [ 8, 8 ]
    assert_no_broadcasts(@map.stream) { perform :write_sign, x: 2, z: 3, text: "from afar" }

    perform :move, x: 2, z: 2, facing: 0
    perform :write_sign, x: 2, z: 3, text: "   "
    assert_equal "Write something first.", last("sign_refused")["message"]
    perform :write_sign, x: 2, z: 3, text: "a" * 501
    assert_equal "Notes can be at most 500 characters and 12 lines.", last("sign_refused")["message"]
    assert_equal 0, Kenneytiny::SignNote.count
  end

  test "ten notes per ten minutes per name" do
    join "Rae", at: [ 2, 2 ]
    11.times { |i| perform :write_sign, x: 2, z: 3, text: "note #{i}" }
    assert_equal 10, Kenneytiny::SignNote.count
    assert_match "wait a few minutes", last("sign_refused")["message"]
  end

  test "moderators see the history, clear the note and put an earlier one back" do
    join "Rae", at: [ 2, 2 ]
    perform :write_sign, x: 2, z: 3, text: "first"
    perform :write_sign, x: 2, z: 3, text: "rude"
    first = Kenneytiny::SignNote.find_by!(text: "first")

    join "Owner", at: [ 9, 9 ] # moderators don't need to be next to it
    perform :clear_sign, x: 2, z: 3
    perform :move, x: 2, z: 2, facing: 0
    perform :use, x: 2, z: 3
    sign = last("sign")
    assert_nil sign["note"], "cleared"
    assert sign["can_moderate"]
    assert_equal %w[ rude first ], sign["history"].map { it["text"] }

    perform :restore_sign, x: 2, z: 3, id: first.id
    assert_equal [ "first", "Rae" ], Kenneytiny::SignNote.last.then { [ it.text, it.author ] }
  end

  test "visitors can't clear or restore" do
    join "Rae", at: [ 2, 2 ]
    perform :write_sign, x: 2, z: 3, text: "mine"
    assert_no_broadcasts(@map.stream) do
      perform :clear_sign, x: 2, z: 3
      perform :restore_sign, x: 2, z: 3, id: Kenneytiny::SignNote.last.id
    end
  end
end
