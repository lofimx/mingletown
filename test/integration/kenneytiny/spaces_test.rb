require "test_helper"

class Kenneytiny::SpacesTest < ActionDispatch::IntegrationTest
  include ActionCable::TestHelper

  PASSWORD = "hunter2hunter2".freeze

  setup { tiny_town }

  def log_in_claimed(name)
    claimed(name) unless User.claimed(name)
    log_in name, password: PASSWORD
  end

  def with_character(name) = Kenneytiny::Player.for(username(name)).update!(character: "knight")

  def make_space_tiny(slug, **) = make_space(slug, template: "empty", world: Kenneytiny, **)

  def create_space(slug, template: "empty", **attrs)
    post kenneytiny_spaces_path, params: { space: { name: slug.titleize, slug: slug, template: template, visibility: "public" }.merge(attrs) }
  end

  test "creating a space needs a claimed name; the creator becomes its Space moderator" do
    log_in "Pat"
    get new_kenneytiny_space_path
    assert_redirected_to kenneytiny_root_path
    assert_match "Set a password", flash[:alert]
    delete session_path

    log_in_claimed "Owner"
    get new_kenneytiny_space_path
    assert_select "input[type=radio][name='space[template]']", 3
    create_space "acme", template: "town"
    space = Kenneytiny::Space.find_by!(slug: "acme")
    assert_redirected_to kenneytiny_space_path(space)
    assert_equal [ "Owner" ], space.moderators.pluck(:username)
    assert_equal %w[ cottage dungeon shop town-square ], space.maps.pluck(:slug).sort

    get kenneytiny_root_path
    assert_select "[data-space=acme]", text: /Space moderator/
  end

  test "each name may have #{Kenneytiny::Space::MAX_PER_CREATOR} spaces" do
    log_in_claimed "Owner"
    3.times { create_space "space-#{it}" }
    create_space "four"
    assert_response :unprocessable_content
    assert_select "[role=alert]", /already have 3 spaces/
  end

  test "the Spaces page lists the town and public spaces, not unlisted or private ones" do
    make_space_tiny("open")
    make_space_tiny("hidden", visibility: "unlisted")
    make_space_tiny("secret", visibility: "private")
    log_in "Pat"
    get kenneytiny_root_path
    assert_select "[data-space]", 2
    assert_select "[data-space=town]"
    assert_select "[data-space=open]"
    assert_select "a", text: "Create a space", count: 0
  end

  test "unlisted spaces open from their link" do
    space = make_space_tiny("hidden", visibility: "unlisted")
    log_in "Pat"
    with_character "Pat"
    get kenneytiny_space_path(space)
    assert_redirected_to kenneytiny_space_map_path(space, space.home_map)
  end

  test "members-only spaces: outsiders see a notice; members get in, unclaimed ones only in their own session" do
    space = make_space_tiny("club", visibility: "private")
    log_in "Pat"
    with_character "Pat"
    get kenneytiny_space_path(space)
    assert_response :forbidden
    assert_select "p", /for its members only/
    get kenneytiny_space_map_path(space, space.home_map)
    assert_redirected_to kenneytiny_space_path(space)

    assert_nil space.grant("Pat", "member") # Pat is online in this session
    get kenneytiny_space_path(space)
    assert_redirected_to kenneytiny_space_map_path(space, space.home_map)

    delete session_path # logging out ends the session, and the membership with it
    assert_empty space.members
  end

  test "password spaces: a claimed name keeps its pass until the password changes" do
    space = make_space_tiny("club", visibility: "private", access: "password", password: "letmein")
    log_in_claimed "Bea"
    with_character "Bea"
    get kenneytiny_space_path(space)
    assert_select "input[type=password][autocomplete=current-password]"

    post pass_kenneytiny_space_path(space), params: { password: "nope" }
    assert_response :unprocessable_content
    assert_select "[role=alert]", /isn't right/
    post pass_kenneytiny_space_path(space), params: { password: "letmein" }
    assert_redirected_to kenneytiny_space_path(space)
    follow_redirect!
    assert_redirected_to kenneytiny_space_map_path(space, space.home_map)

    space.update!(password: "changed")
    get kenneytiny_space_path(space)
    assert_response :forbidden
  end

  test "a link followed before logging in, then the space's password: you end up where the link pointed" do
    space = make_space_tiny("club", visibility: "private", access: "password", password: "letmein")
    cellar = space.home_map.dup.tap { it.update!(slug: "cellar", name: "Cellar") }
    with_character "Zed"

    get kenneytiny_space_map_path(space, cellar) # someone shared a link to the Cellar
    assert_redirected_to root_path
    log_in "Zed"
    assert_redirected_to kenneytiny_space_map_path(space, cellar)
    follow_redirect!
    assert_redirected_to kenneytiny_space_path(space) # its password gate

    post pass_kenneytiny_space_path(space), params: { password: "letmein" }
    assert_redirected_to kenneytiny_space_map_path(space, cellar)
    follow_redirect!
    assert_response :success
  end

  test "the remembered destination is used once, and only within the space whose password was given" do
    space = make_space_tiny("club", visibility: "private", access: "password", password: "letmein")
    other = make_space_tiny("other", visibility: "private", access: "password", password: "letmein")
    log_in "Zed"
    with_character "Zed"
    get kenneytiny_space_map_path(other, other.home_map) # bounced to Other's gate; Other's map is remembered
    post pass_kenneytiny_space_path(space), params: { password: "letmein" }
    assert_redirected_to kenneytiny_space_path(space), "not Other's map"
    post pass_kenneytiny_space_path(other), params: { password: "letmein" }
    assert_redirected_to kenneytiny_space_path(other), "already used up"
  end

  test "password spaces: an unclaimed name's pass lasts this browser session only" do
    space = make_space_tiny("club", visibility: "private", access: "password", password: "letmein")
    log_in "Zed"
    with_character "Zed"
    post pass_kenneytiny_space_path(space), params: { password: "letmein" }
    get kenneytiny_space_path(space)
    assert_redirected_to kenneytiny_space_map_path(space, space.home_map)
    assert_empty space.passes

    delete session_path
    log_in "Zed"
    get kenneytiny_space_path(space)
    assert_response :forbidden
  end

  test "settings: Space moderators of this space and World moderators only, each labelled" do
    space = make_space_tiny("club")
    log_in "Pat"
    get kenneytiny_space_settings_path(space)
    assert_response :not_found
    delete session_path

    log_in_claimed "Owner"
    get kenneytiny_space_settings_path(space)
    assert_select ".kt-badge", "Space moderator"
    get kenneytiny_space_settings_path(tiny_town)
    assert_response :not_found, "a Space moderator doesn't moderate other spaces"
    delete session_path

    Kenneytiny::Moderator.grant!(claimed("World"))
    log_in "World", password: PASSWORD
    get kenneytiny_space_settings_path(space)
    assert_select ".kt-badge", "World moderator"
  end

  test "moderators change who can enter, which tells everyone inside to re-check" do
    space = make_space_tiny("club")
    log_in_claimed "Owner"
    assert_broadcast_on(space.access_stream, type: "access_changed") do
      patch kenneytiny_space_settings_path(space), params: { space: { name: "Club", visibility: "private", access: "password", password: "letmein" } }
    end
    assert_redirected_to kenneytiny_space_settings_path(space)
    assert space.reload.password_protected?

    patch kenneytiny_space_settings_path(space), params: { space: { name: "", visibility: "public" } }
    assert_response :unprocessable_content
    assert_select "[role=alert]", /Name can't be blank/
  end

  test "moderators allow combat in their space, the town included" do
    space = make_space_tiny("arena")
    log_in_claimed "Owner"
    get kenneytiny_space_settings_path(space)
    assert_select "input[type=checkbox][name='space[combat_allowed]']:not([checked])"
    patch kenneytiny_space_settings_path(space), params: { space: { name: "Arena", combat_allowed: "1" } }
    assert space.reload.combat?
    delete session_path

    Kenneytiny::Moderator.grant!(claimed("World"))
    log_in "World", password: PASSWORD
    get kenneytiny_space_settings_path(tiny_town)
    assert_select "input[type=checkbox][name='space[combat_allowed]']:not([checked])"
    assert_select "input[name='space[visibility]']", 0, "the town is still always public"
    patch kenneytiny_space_settings_path(tiny_town), params: { space: { name: tiny_town.name, combat_allowed: "1" } }
    assert tiny_town.reload.combat?
    assert_not tiny_town.private?
  end

  test "moderators add and remove people; the last moderator stays" do
    space = make_space_tiny("club", visibility: "private")
    claimed("Bea")
    log_in_claimed "Owner"
    post kenneytiny_space_roles_path(space), params: { name: "bea", role: "moderator" }
    assert_equal "Bea is now a Space moderator.", flash[:notice]
    post kenneytiny_space_roles_path(space), params: { name: "Ghost", role: "member" }
    assert_match "isn't online", flash[:alert]

    get kenneytiny_space_settings_path(space)
    assert_select "button[aria-label='Remove Bea as moderator']"

    assert_broadcast_on(space.access_stream, type: "access_changed") { delete kenneytiny_space_role_path(space, "bea") }
    delete kenneytiny_space_role_path(space, "owner")
    assert_match "last moderator", flash[:alert]
  end

  test "deleting a space closes it; its moderators restore it from the Spaces page" do
    space = make_space_tiny("club")
    log_in_claimed "Owner"
    assert_broadcast_on(space.access_stream, type: "access_changed") { delete kenneytiny_space_path(space) }
    assert space.reload.deleted?

    get kenneytiny_space_path(space)
    assert_redirected_to kenneytiny_root_path
    assert_equal "Club has been closed.", flash[:alert]
    get kenneytiny_root_path
    assert_select "[data-space=club] button", "Restore"
    post restore_kenneytiny_space_path(space)
    assert_not space.reload.deleted?
  end

  test "a Space moderator edits their own space's maps only, within its limits" do
    space = make_space_tiny("club", template: "empty")
    log_in_claimed "Owner"
    get kenneytiny_space_editor_root_path(space)
    assert_response :success
    get kenneytiny_space_editor_root_path(tiny_town)
    assert_response :not_found

    # Portals may only lead to maps in the same space.
    data = space.home_map.map_data.merge("portals" => [ { "x" => 1, "z" => 1, "to" => "town-square", "label" => "Town Square", "arrive" => { "x" => 1, "z" => 1 } } ])
    patch kenneytiny_space_editor_map_path(space, space.home_map), params: { map_data: data, lock_version: space.home_map.lock_version,
      map: { name: "Main", video_mode: "proximity" } }, as: :json
    assert_response :unprocessable_content

    9.times { space.maps.create!(slug: "m#{it}", name: "M#{it}", map_data: space.home_map.map_data) }
    get kenneytiny_space_editor_root_path(space)
    assert_select ".kt-hint", /the most a space can have/
    get new_kenneytiny_space_editor_map_path(space)
    assert_redirected_to kenneytiny_space_editor_root_path(space)
  end

  test "the world menu says which kind of moderator you are, and links to Spaces" do
    space = make_space_tiny("club")
    log_in_claimed "Owner"
    with_character "Owner"
    get kenneytiny_space_map_path(space, space.home_map)
    assert_select "#kt-menu a", text: "Spaces"
    assert_select "#kt-menu-moderator-title", "Space moderator"
    assert_select "#kt-menu a[href=?]", kenneytiny_space_settings_path(space), text: "Space settings"

    get kenneytiny_space_map_path(tiny_town, town_square)
    assert_select "#kt-menu-moderator-title", count: 0
  end

  test "admins and World moderators see every space and can take one down" do
    space = make_space_tiny("club", visibility: "private")
    log_in "Pat"
    get kenneytiny_admin_spaces_path
    assert_response :not_found
    delete session_path

    User.create!(username: "Admin", password: PASSWORD, admin: true)
    log_in "Admin", password: PASSWORD
    get admin_path
    assert_select "a[href='/kenneytiny/admin/spaces']"
    get kenneytiny_admin_spaces_path
    assert_select "[data-space]", 2
    assert_select "[data-space=town] button", text: "Delete", count: 0
    delete kenneytiny_admin_space_path(space)
    assert space.reload.deleted?
    post restore_kenneytiny_admin_space_path(space)
    assert_not space.reload.deleted?
  end
end
