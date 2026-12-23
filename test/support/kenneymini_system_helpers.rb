# Shared acceptance-test steps for the Kenney Mini world (on top of MingletownSystemHelpers).
module KenneyminiSystemHelpers
  include MingletownSystemHelpers

  WORLD_LOAD = 60 # seconds; SwiftShader + ~60 GLB downloads on a cold Vite build

  # From Mingle Town's world list, through Kenney Mini's Spaces page, into the town.
  def go_into_town
    click_on "Enter Kenney Mini"
    assert_selector "h1", text: "Kenney Mini"
    click_on "Enter Kenney Mini Town"
  end

  # Into the town's Plaza as +character+ (its label, e.g. "Knight": newcomers
  # get one at random, so it's set first). media: :without_media or
  # :with_media (the fake camera and mic, on before any call).
  def enter_world_as(name, character:, media: :without_media)
    log_in_as name
    assert_selector "h1", text: "Choose a world"
    Kenneymini::Player.for(Username.new(name)).update!(character: Kenneymini::Character::ALL.find { Kenneymini::Character.label(it) == character })
    go_into_town
    join media
    assert_selector "#km-roster li[data-username=#{name}]", visible: :all, wait: 10 # collapsed on phones
  end

  # Waits for the world; with media, turns the camera and mic on.
  def join(media)
    assert_selector "#km-game[data-ready=true]", wait: WORLD_LOAD
    turn_on_media if media == :with_media
  end

  def self_cell = find("#km-game")["data-self-cell"]

  # In the Welcome room: stands beside Security, facing them, and talks (the action key).
  def talk_to_security(name = "Alice")
    player(name).update!(x: 5, z: 2, facing: Math::PI)
    visit "/kenneymini/spaces/town/maps/welcome"
    assert_selector "#km-game[data-ready=true]", wait: WORLD_LOAD
    assert_selector "[data-testid=action-prompt]", text: /Space\s+Talk to Security/
    press :space
  end

  # Travels through the menu: Menu → Go to › → "Go to <place>".
  def go_to(place)
    click_on "Menu"
    click_on "Go to"
    click_on "Go to #{place}"
  end

  # Holds a movement key until the player has moved to another cell.
  #
  # Waiting for the cell to change (instead of holding for a fixed duration)
  # keeps this reliable on slow CI renderers.
  def walk(key)
    start = self_cell
    key_down(key)
    assert_no_selector "#km-game[data-self-cell='#{start}']", wait: 15
  ensure
    key_up(key)
    sleep 0.5 # let the final "came to rest" position report land (MoveReporter throttles to 100 ms)
  end

  # Clicks a portal's floating label (which walks you there) and waits to arrive on the other map.
  def take_portal(label, to:)
    find(".km-portal", text: label).click
    assert_current_path(%r{/kenneymini/spaces/town/maps/#{to}}, wait: 30)
    assert_selector "#km-game[data-ready=true]", wait: WORLD_LOAD
  end

  def player(name) = Kenneymini::Player.find_by!(username_key: name.downcase)
end
