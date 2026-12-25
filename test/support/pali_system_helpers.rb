# Shared acceptance-test steps for the Pali world (on top of MingletownSystemHelpers).
module PaliSystemHelpers
  include MingletownSystemHelpers

  PALI_LOAD = 30 # seconds; a cold Vite build may come first

  # From Mingle Town's world list, through the character picker and the
  # country picker (India: into the Village).
  def enter_pali_as(name, character: "Indigo", media: :without_media, begin_in: "India")
    log_in_as name
    assert_selector "h1", text: "Choose a world"
    click_on "Enter Pali"
    assert_selector "h1", text: "Choose your character"
    choose character, allow_label_click: true
    click_on "Enter Pali"
    assert_selector "h1", text: "Where would you like to begin?"
    click_on begin_in
    pali_join media
    assert_selector "#pl-roster li[data-username=#{name}]", visible: :all, wait: 10 # collapsed on phones
  end

  def pali_join(media = :without_media)
    assert_pali_ready
    turn_on_media if media == :with_media
  end

  def assert_pali_ready = assert_selector("#pl-game[data-ready=true]", wait: PALI_LOAD)

  def pali_cell = find("#pl-game")["data-self-cell"]

  def pali_canvas = find("#pl-game canvas[role=application]")

  def pali_menu(&)
    find("[data-testid=menu-button]").click
    within("#pl-menu", &)
  end

  # Holds a movement key until the player has moved to another cell.
  def pali_walk(key)
    start = pali_cell
    key_down(key)
    assert_no_selector "#pl-game[data-self-cell='#{start}']", wait: 15
  ensure
    key_up(key)
    sleep 0.5 # let the final "came to rest" position report land
  end

  def pali_player(name) = Pali::Player.find_by!(username_key: name.downcase)
end
