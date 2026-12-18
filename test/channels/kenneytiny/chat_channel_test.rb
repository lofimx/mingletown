require "test_helper"

class Kenneytiny::ChatChannelTest < ActionCable::Channel::TestCase
  tests Kenneytiny::ChatChannel

  setup do
    @map = town_square
    @name = username("Rae")
    Presence.claim(@name, token: "t1")
    Kenneytiny::Player.for(@name).update!(character: "wizard")
    stub_connection username: @name, presence_token: "t1", browser_secret: "s1"
  end

  test "lists the space and map rooms, on Kenney Tiny's own streams" do
    subscribe map_id: @map.id
    rooms = transmissions.last
    assert_equal "rooms", rooms["type"]
    assert_equal [ "space:#{tiny_town.id}", "map:#{@map.id}" ], rooms["rooms"].map { it["key"] }.first(2)
    assert_has_stream "kenneytiny:chat:space:#{tiny_town.id}"
  end

  test "posting saves the message in Kenney Tiny's tables and delivers it to the room" do
    subscribe map_id: @map.id
    room = "map:#{@map.id}"
    assert_broadcasts("kenneytiny:chat:#{room}", 1) { perform :post, room: room, body: "hello @nobody" }
    message = Kenneytiny::ChatMessage.last
    assert_equal [ "Rae", "hello @nobody" ], [ message.author, message.body ]
    assert_empty message.mentions
    assert_equal 0, Kenneymini::ChatMessage.count
  end

  test "DMs go to both people's user streams" do
    Kenneytiny::Player.for(username("Bo"))
    subscribe map_id: @map.id
    assert_broadcasts("kenneytiny:chat:user:bo", 1) { perform :post, room: "dm:bo|rae", body: "hi" }
  end

  test "people who can't enter the space can't subscribe" do
    space = make_space("hideout", template: "farm", visibility: "private", world: Kenneytiny)
    subscribe map_id: space.home_map.id
    assert subscription.rejected?
  end
end
