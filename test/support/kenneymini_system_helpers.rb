# Shared acceptance-test steps for the Kenney Mini world.
module KenneyminiSystemHelpers
  WORLD_LOAD = 60 # seconds; SwiftShader + ~60 GLB downloads on a cold Vite build
  CONNECT = 30 # seconds; WebRTC between two headless browsers

  def log_in_as(name, password: nil)
    visit root_path
    fill_in "Name", with: name
    fill_in "Password (only for claimed names)", with: password if password
    click_on "Enter"
  end

  # From Mingle Town's world list, through Kenney Mini's Spaces page, into the town.
  def go_into_town
    click_on "Enter Kenney Mini"
    assert_selector "h1", text: "Kenney Mini"
    click_on "Enter Kenney Mini Town"
  end

  # media: :without_media or :with_media (fake camera + mic)
  def enter_world_as(name, character:, media: :without_media)
    log_in_as name
    assert_selector "h1", text: "Choose a world"
    go_into_town
    assert_selector "h1", text: "Choose your character"
    choose character, allow_label_click: true
    click_on "Enter Kenney Mini"
    join media
    assert_selector "#km-roster li[data-username=#{name}]", visible: :all, wait: 10 # collapsed on phones
  end

  # Answers the pre-join check.
  def join(media)
    assert_selector "dialog[open]", text: "Ready to join", wait: WORLD_LOAD
    if media == :with_media
      assert_selector ".mt-prejoin button[aria-pressed=true][aria-label='Camera: on']", wait: 10
      click_on "Join now"
    else
      click_on "Join without camera and mic"
    end
    assert_selector "#km-game[data-ready=true]", wait: WORLD_LOAD
  end

  def self_cell = find("#km-game")["data-self-cell"]

  # Travels through the menu: Menu → Go to › → "Go to <place>".
  def go_to(place)
    click_on "Menu"
    click_on "Go to"
    click_on "Go to #{place}"
  end

  # Holds a movement key until the player has moved to another cell.
  #
  # Press and release are separate actions with real waiting in between: inside
  # a single Selenium action chain, headless Chrome doesn't run animation frames
  # during a pause. Waiting for the cell to change (instead of a fixed duration)
  # keeps this reliable on slow CI renderers.
  def walk(key)
    start = self_cell
    page.driver.browser.action.key_down(key).perform
    assert_no_selector "#km-game[data-self-cell='#{start}']", wait: 15
  ensure
    page.driver.browser.action.key_up(key).perform
    sleep 0.5 # let the final "came to rest" position report land (MoveReporter throttles to 100 ms)
  end

  # Clicks a portal's floating label (which walks you there) and waits to arrive on the other map.
  def take_portal(label, to:)
    find(".km-portal", text: label).click
    assert_current_path(%r{/kenneymini/spaces/town/maps/#{to}}, wait: 30)
    assert_selector "#km-game[data-ready=true]", wait: WORLD_LOAD
  end

  def tile(name, connected: true) = "[data-tile=#{name}][data-connected=#{connected}]"

  def player(name) = Kenneymini::Player.find_by!(username_key: name.downcase)

  def wait_until(timeout: 5)
    deadline = Time.current + timeout
    until yield
      raise "condition not met within #{timeout}s" if Time.current > deadline
      sleep 0.1
    end
  end

  def open_chat
    find("[data-testid=chat-button]").click
    assert_selector "#km-chat", visible: true
  end

  def open_room(title, section: nil, wait: Capybara.default_max_wait_time)
    scope = section ? "[data-section=#{section}] " : ""
    find("#{scope}.km-chat__room-item", text: title, match: :first, wait: wait).click
    assert_selector ".km-chat__title", text: title
  end

  def composer = find(".km-chat__composer textarea")

  def say(text)
    composer.send_keys(text, :enter)
    assert_selector ".km-chat__message", text: text, wait: 10
  end

  # What the screen-reader live region last said (see Announcer).
  def assert_announced(text, wait: 10)
    assert_selector "[data-testid=announcer]", text: text, visible: :all, wait: wait
  end

  def focused = evaluate_script("document.activeElement")

  def emulate_media(scheme)
    page.driver.browser.execute_cdp("Emulation.setEmulatedMedia", features: [
      { name: "prefers-color-scheme", value: scheme },
      { name: "prefers-reduced-motion", value: "reduce" } # no mid-fade colours for axe to measure
    ])
  end
end
