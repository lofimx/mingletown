require "application_system_test_case"

# Spaces: creating one, private ones (members and passwords), moderators, and
# being sent out when access changes.
class KenneyminiSpacesTest < ApplicationSystemTestCase
  include KenneyminiSystemHelpers
  include AxeHelpers

  PASSWORD = "hunter2hunter2".freeze

  setup { plaza }

  def claim(name) = User.create!(username: name, password: PASSWORD)

  test "a claimed name creates a private space from a template, adds a member, and they meet there" do
    claim("Owner")
    claim("Bea")
    log_in_as "Owner", password: PASSWORD
    click_on "Enter Kenney Mini"
    click_on "Create a space"
    fill_in "Name", with: "Board Games"
    fill_in "Address (lowercase letters, digits and dashes)", with: "board-games"
    choose "Chatroom", allow_label_click: true
    choose "Private", allow_label_click: true
    choose "Members only", allow_label_click: true
    click_on "Create space"

    choose "Knight", allow_label_click: true
    click_on "Enter Kenney Mini"
    join :without_media
    assert_selector ".km-hud__space", text: "Board Games"
    assert_selector "[data-map-name]", text: "Lounge"

    click_on "Menu"
    click_on "Space moderator"
    click_on "Space settings"
    assert_selector "h1", text: "Board Games settings"
    within("#km-space-people") do
      fill_in "Name", with: "Bea"
      click_on "Add"
    end
    assert_text "Bea is now a member."
    assert_selector "[data-person=bea]"
    click_on "Enter Board Games"
    assert_selector "#km-game[data-ready=true]", wait: WORLD_LOAD

    using_session(:bea) do
      log_in_as "Bea", password: PASSWORD
      click_on "Enter Kenney Mini"
      within("[data-space=board-games]") { assert_text "Member" }
      click_on "Enter Board Games"
      choose "Robot", allow_label_click: true
      click_on "Enter Kenney Mini"
      join :without_media
      assert_selector "#km-roster li[data-username=Owner]", visible: :all, wait: 10
    end
  end

  test "an unclaimed name gets into a password space with the password" do
    space = make_space("club", visibility: "private", access: "password", password: "letmein")
    log_in_as "Zed"
    assert_selector "h1", text: "Choose a world"
    visit kenneymini_space_path(space)
    assert_text "This space is private. Enter its password"
    fill_in "Password", with: "nope"
    click_on "Enter"
    assert_selector "[role=alert]", text: "That password isn't right."
    fill_in "Password", with: "letmein"
    click_on "Enter"
    choose "Knight", allow_label_click: true
    click_on "Enter Kenney Mini"
    join :without_media
    assert_selector ".km-hud__space", text: "Club"
  end

  test "people are sent out when a space becomes private, and can't come back" do
    space = make_space("club")
    enter_world_as "Pat", character: "Knight"
    visit kenneymini_space_path(space) # no pre-join this time: it's remembered for the session
    assert_selector "#km-game[data-ready=true]", wait: WORLD_LOAD
    assert_selector ".km-hud__space", text: "Club"

    space.update!(visibility: "private")
    space.access_changed!
    assert_text "This space is for its members only.", wait: 10
    assert_current_path kenneymini_space_path(space)
  end

  test "Spaces pages pass axe, in light and dark" do
    space = make_space("club", creator: "Owner")
    Kenneymini::Moderator.grant!(claim("World"))
    log_in_as "Owner", password: PASSWORD
    assert_selector "h1", text: "Choose a world"
    %w[ light dark ].each do |scheme|
      emulate_media(scheme)
      visit kenneymini_root_path
      assert_selector "[data-space=club]"
      assert_accessible
      visit new_kenneymini_space_path
      assert_accessible
      visit kenneymini_space_settings_path(space)
      assert_selector "h1", text: "Club settings"
      assert_accessible
    end
  end

  test "the password form, the admin page and the World moderator badge pass axe" do
    make_space("secret", visibility: "private", access: "password", password: "letmein")
    log_in_as "Pat"
    assert_selector "h1", text: "Choose a world"
    visit kenneymini_space_path("secret")
    assert_selector "input[type=password]"
    assert_accessible

    using_session(:world_moderator) do
      Kenneymini::Moderator.grant!(claim("World"))
      log_in_as "World", password: PASSWORD
      assert_selector "h1", text: "Choose a world"
      visit kenneymini_root_path
      assert_selector ".km-badge", text: "World moderator"
      click_on "All spaces"
      assert_selector "[data-space=secret]"
      assert_accessible
    end
  end
end
