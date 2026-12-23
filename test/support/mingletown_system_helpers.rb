# Acceptance-test steps for Mingle Town itself and the framework every world
# shares (logging in, chat, calls, announcements). World helpers include this.
module MingletownSystemHelpers
  CONNECT = 30 # seconds; WebRTC between two headless browsers

  # Logs in and goes to the world list (/worlds, remembered as where you
  # were going), so steps can choose a world as before. New names would
  # otherwise land in Kenney Mini's Welcome room: see log_in_fresh.
  def log_in_as(name, password: nil)
    visit worlds_path
    log_in_fresh(name, password: password)
  end

  # Logs in from the front page, landing wherever a login lands.
  def log_in_fresh(name, password: nil)
    visit root_path unless page.has_field?("Name", wait: 0)
    fill_in "Name", with: name
    fill_in "Password", with: password if password # shows once the name turns out to be claimed
    click_on "Enter"
  end

  # Turns on the fake camera and mic with the call controls, so no call
  # stops to ask for them (framework/media/MediaGate).
  def turn_on_media
    within(".mt-controls") do
      find("button[aria-label='Microphone: off']").click
      assert_selector "button[aria-pressed=true][aria-label='Microphone: on']", wait: 10
      find("button[aria-label='Camera: off']").click
      assert_selector "button[aria-pressed=true][aria-label='Camera: on']", wait: 10
    end
  end

  # Answers the camera and mic prompt a starting call opens.
  def answer_media_prompt(with:, call_with: nil)
    within("[data-testid=media-prompt][open]", wait: CONNECT) do
      assert_selector "h2", text: "Turn on your camera and mic for your call with #{call_with}?" if call_with
      if with == :media
        assert_selector "button[aria-pressed=true][aria-label='Camera: on']", wait: 10
        click_on "Join call"
      else
        click_on "Join without camera and mic"
      end
    end
    assert_no_selector "[data-testid=media-prompt]"
  end

  # A video tile in the call strip.
  def tile(name, connected: true) = "[data-tile=#{name}][data-connected=#{connected}]"

  def wait_until(timeout: 5)
    deadline = Time.current + timeout
    until yield
      raise "condition not met within #{timeout}s" if Time.current > deadline
      sleep 0.1
    end
  end

  def open_chat
    find("[data-testid=chat-button]").click
    assert_selector "#mt-chat", visible: true
  end

  def open_room(title, section: nil, wait: Capybara.default_max_wait_time)
    scope = section ? "[data-section=#{section}] " : ""
    find("#{scope}.mt-chat__room-item", text: title, match: :first, wait: wait).click
    assert_selector ".mt-chat__title", text: title
  end

  def composer = find(".mt-chat__composer textarea")

  def say(text)
    composer.send_keys(text, :enter)
    assert_selector ".mt-chat__message", text: text, wait: 10
  end

  # What the screen-reader live region last said (see Announcer).
  def assert_announced(text, wait: 10)
    assert_selector "[data-testid=announcer]", text: text, visible: :all, wait: wait
  end

  def focused = evaluate_script("document.activeElement")
end
