# Shared acceptance-test steps for the Kenney Tiny world (on top of MingletownSystemHelpers).
module KenneytinySystemHelpers
  include MingletownSystemHelpers

  TINY_LOAD = 30 # seconds; two small sprite sheets, but a cold Vite build may come first

  # From Mingle Town's world list, through Kenney Tiny's Spaces page, into the town.
  def go_into_tiny_town
    click_on "Enter Kenney Tiny"
    assert_selector "h1", text: "Kenney Tiny"
    click_on "Enter Kenney Tiny Town"
  end

  # From Mingle Town's world list, through the Spaces page and the character
  # picker, into Town Square. media: :without_media or :with_media (fake camera + mic)
  def enter_tiny_as(name, character:, media: :without_media, password: nil)
    log_in_as name, password: password
    assert_selector "h1", text: "Choose a world"
    go_into_tiny_town
    assert_selector "h1", text: "Choose your character"
    choose character, allow_label_click: true
    click_on "Enter Kenney Tiny"
    tiny_join media
    assert_selector "#kt-roster li[data-username=#{name}]", visible: :all, wait: 10 # collapsed on phones
  end

  # Waits for the world; with media, turns the camera and mic on (nothing is asked on arrival).
  def tiny_join(media = :without_media)
    assert_tiny_ready
    turn_on_media if media == :with_media
  end

  def assert_tiny_ready = assert_selector("#kt-game[data-ready=true]", wait: TINY_LOAD)

  def tiny_cell = find("#kt-game")["data-self-cell"]

  def tiny_canvas = find("#kt-game canvas[role=application]")

  # Holds a movement key until the player has moved to another cell.
  def tiny_walk(key)
    start = tiny_cell
    key_down(key)
    assert_no_selector "#kt-game[data-self-cell='#{start}']", wait: 15
  ensure
    key_up(key)
    sleep 0.5 # let the final "came to rest" position report land
  end

  def tiny_player(name) = Kenneytiny::Player.find_by!(username_key: name.downcase)
end
