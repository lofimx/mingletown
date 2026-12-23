require "test_helper"

class Kenneymini::WorldTest < ActionDispatch::IntegrationTest
  setup { plaza }

  def choose_character(id = "character-knight")
    post kenneymini_character_path, params: { character: id }
  end

  test "the world requires a name" do
    get kenneymini_root_path
    assert_redirected_to root_path
  end

  test "first visit: the Spaces page, then Plaza with a character chosen at random (never Security's)" do
    log_in "Pat"
    get kenneymini_root_path
    assert_response :success
    assert_select "[data-space=town] a", text: "Enter"

    get kenneymini_space_path(town)
    assert_redirected_to kenneymini_space_map_path(town, plaza)
    character = Kenneymini::Player.for(username("Pat")).character
    assert Kenneymini::Character.valid?(character)
    assert_not_equal Kenneymini::Character::SECURITY, character
    follow_redirect!
    assert_select "#km-game[data-map-id='#{plaza.id}'][data-username='Pat'][data-video-mode='explicit'][data-space-url='/kenneymini/spaces/town']"
  end

  test "entering a space returns you to the map you were last on there" do
    log_in "Pat"
    choose_character
    Kenneymini::Player.for(username("Pat")).enter(meeting_room)
    get kenneymini_space_path(town)
    assert_redirected_to kenneymini_space_map_path(town, meeting_room)
  end

  test "links from before Spaces lead into the town" do
    log_in "Pat"
    get "/kenneymini/maps/meeting-room?from=plaza"
    assert_redirected_to kenneymini_space_map_path(town, "meeting-room", from: "plaza")
  end

  test "map JSON is served by slug" do
    log_in "Pat"
    get kenneymini_space_map_path(town, meeting_room, format: :json)
    body = response.parsed_body
    assert_equal [ "Meeting Room", "room" ], [ body["name"], body["video_mode"] ]
    assert_equal "plaza", body.dig("map_data", "portals", 0, "to")
  end

  test "arriving through a portal places you at the portal's arrival point" do
    log_in "Pat"
    choose_character
    get kenneymini_space_map_path(town, meeting_room, from: "plaza")
    assert_response :success
    player = Kenneymini::Player.for(username("Pat"))
    assert_equal [ meeting_room.id, 5.0, 6.0 ], [ player.map_id, player.x, player.z ]
  end

  test "an unknown ?from is ignored (you arrive at the spawn)" do
    log_in "Pat"
    choose_character
    get kenneymini_space_map_path(town, meeting_room, from: "nowhere")
    assert_equal [ 5.0, 6.0 ], Kenneymini::Player.for(username("Pat")).then { [ it.x, it.z ] }
  end

  test "a full map turns you away to Plaza" do
    meeting_room.update!(capacity: 1)
    Presence.claim(username("Quinn"), token: "q")
    Presence.locate(username("Quinn"), "q", world: "kenneymini", location: meeting_room.location)

    log_in "Pat"
    choose_character
    get kenneymini_space_map_path(town, meeting_room, from: "plaza")
    assert_redirected_to kenneymini_space_map_path(town, plaza)
    follow_redirect!
    assert_select "[role=alert]", /Meeting Room is full/
  end
end
