# Shared acceptance-test steps for the Doom world (on top of MingletownSystemHelpers).
module DoomSystemHelpers
  include MingletownSystemHelpers

  DOOM_LOAD = 60 # seconds: freedoom.wad is 11 MB, and a cold Vite build may come first

  # From Mingle Town's world list, through Doom's Spaces page, into the office.
  def go_into_doom_office
    click_on "Enter Doom"
    assert_selector "h1", text: "Doom"
    click_on "Enter Doom Office"
  end

  # Logs in and walks into the office's Lobby (a character is chosen at random).
  # media: :without_media or :with_media (fake camera and mic)
  def enter_doom_as(name, media: :without_media, password: nil)
    log_in_as name, password: password
    assert_selector "h1", text: "Choose a world"
    go_into_doom_office
    doom_join media
    assert_selector "#dm-roster li[data-username=#{name}]", visible: :all, wait: 10
  end

  # Puts +name+ on +map+ at a cell, facing a way (:north, :south, :east, :west), before they arrive.
  def place(name, map, x:, z:, facing:)
    player = Doom::Player.for(Username.new(name))
    player.update!(map: map, x: x, z: z, facing: { south: 0.0, east: Math::PI / 2, north: Math::PI, west: -Math::PI / 2 }.fetch(facing))
    player.choose_random_character!
  end

  def doom_join(media = :without_media)
    assert_doom_ready
    turn_on_media if media == :with_media
  end

  def assert_doom_ready = assert_selector("#dm-game[data-ready=true]", wait: DOOM_LOAD)

  def doom_cell = find("#dm-game")["data-self-cell"]

  def doom_view = find("#dm-game canvas[role=application]")

  # Once connected, the page says who else is here, over whatever it said last:
  # wait for it before doing anything whose announcement matters.
  def assert_doom_joined(map) = assert_announced(/\AYou're in #{map}/)

  # Holds a key until the player has moved to another cell, and stopped there.
  def doom_walk(key = :arrow_up)
    start = doom_cell
    key_down(key)
    assert_no_selector "#dm-game[data-self-cell='#{start}']", wait: 15
  ensure
    key_up(key)
    settled = 0
    last = nil
    wait_until(timeout: 15) { settled = doom_cell == last ? settled + 1 : 0; last = doom_cell; sleep 0.2; settled >= 4 } # the last steps are drawn, and reported
  end

  def doom_player(name) = Doom::Player.find_by!(username_key: name.downcase)
end
