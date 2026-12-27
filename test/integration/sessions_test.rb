require "test_helper"

class SessionsTest < ActionDispatch::IntegrationTest
  setup { town } # the Welcome room

  test "a new name lands in Kenney Mini Town's Welcome room" do
    log_in "Lena"
    assert_redirected_to "/kenneymini/spaces/town/maps/welcome"
  end

  test "a name that has been in Kenney Mini goes back to the space it was last in" do
    space = make_space("book-club")
    Kenneymini::Player.for(username("Lena")).enter(space.home_map)
    log_in "Lena"
    assert_redirected_to "/kenneymini/spaces/book-club"
  end

  test "a claimed name goes back to the world it last played, on a new device too" do
    User.create!(username: "Mo", password: "password1")
    Pali::SeedMap.seed!
    Kenneymini::Player.for(username("Mo")).enter(town.home_map)
    travel(1.minute) { Pali::Player.for(username("Mo")).enter(Pali::Space.town.home_map) }
    log_in "mo", password: "password1"
    assert_redirected_to "/pali"
  end

  test "the world picker is at /worlds, and / takes you where you'd land" do
    log_in "Lena"
    get root_path
    assert_redirected_to "/kenneymini/spaces/town/maps/welcome"
    get worlds_path
    assert_select "[data-testid=current-name]", "Lena"
    assert_select "h1", "Choose a world"
    assert_select "a[href='/kenneymini']", /Enter Kenney Mini/
  end

  test "the world picker needs a name" do
    get worlds_path
    assert_redirected_to root_path
  end

  test "an unclaimed name that is online elsewhere is refused" do
    Presence.claim(username("Lena"), token: "someone-else")
    log_in "lena"
    follow_redirect!
    assert_select "[role=alert]", /online with that name/
    assert_select "[data-testid=current-name]", false
  end

  test "a claimed name needs its password" do
    User.create!(username: "Mo", password: "password1")
    log_in "mo"
    follow_redirect!
    assert_select "[role=alert]", /claimed/

    log_in "mo", password: "password1"
    get worlds_path
    assert_select "[data-testid=current-name]", "Mo"
  end

  test "a page that needed a name is where you go after logging in, even after a wrong password" do
    User.create!(username: "Mo", password: "password1")
    get "/kenneytiny/spaces/town?from=link"
    assert_redirected_to root_path
    log_in "mo", password: "wrong"
    assert_redirected_to root_path
    log_in "mo", password: "password1"
    assert_redirected_to "/kenneytiny/spaces/town?from=link"

    delete session_path
    log_in "mo", password: "password1"
    assert_redirected_to "/kenneymini/spaces/town/maps/welcome", "used once"
  end

  test "only page visits are remembered, not form posts or data requests" do
    post "/kenneytiny/spaces/town/pass", params: { password: "x" }
    get "/kenneytiny/spaces.json"
    log_in "Lena"
    assert_redirected_to "/kenneymini/spaces/town/maps/welcome"
  end

  test "logging out frees the name" do
    log_in "Nia"
    delete session_path
    assert_not Presence.held_by_other?(username("Nia"), "anyone")
  end

  test "setting a password claims the current name" do
    log_in "Omar"
    patch password_settings_path, params: { password: "password1", password_confirmation: "password1" }
    assert User.claimed("omar")&.authenticate("password1")
  end

  test "the login form asks only for a name; its password box is hidden until the name is claimed" do
    get root_path
    assert_select "input[name=username]"
    assert_select "[data-testid=login-password][hidden] input[name=password]"
    assert_select "[data-testid=login-password][hidden] a[href='/password_resets/new']", "Forgot your password?"
    assert_select "a[href='/password_resets/new']", 1, "only with the password box"
    assert_select "form[data-name-claim-url='/api/name_claim']"
  end

  test "a claimed name without its password comes back filled in, its password box showing" do
    User.create!(username: "Mo", password: "password1")
    log_in "mo"
    follow_redirect!
    assert_select "[role=alert]", "This name has already been claimed. Enter its password to use it."
    assert_select "input[name=username][value=mo]"
    assert_select "[data-testid=login-password]:not([hidden]) input[name=password]"
    assert_select "[data-testid=login-password]:not([hidden]) a", "Forgot your password?"

    log_in "mo", password: "wrong"
    follow_redirect!
    assert_select "[data-testid=login-password]:not([hidden])", 1, "and after a wrong one"
  end

  test "a free name that's taken right now comes back filled in, without a password box" do
    Presence.claim(username("Lena"), token: "someone-else")
    log_in "Lena"
    follow_redirect!
    assert_select "input[name=username][value=Lena]"
    assert_select "[data-testid=login-password][hidden]"
  end

  test "anyone can ask whether a name is claimed" do
    User.create!(username: "Mo", password: "password1")
    [ [ "MO", true ], [ "Lena", false ], [ "no spaces!", false ], [ "", false ] ].each do |name, claimed|
      get "/api/name_claim", params: { name: }
      assert_response :success
      assert_equal({ "claimed" => claimed }, response.parsed_body, name)
    end
  end
end
