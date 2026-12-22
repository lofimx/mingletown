# Acceptance-test steps for Mingle Town itself and the framework every world
# shares (logging in, chat, calls, announcements). World helpers include this.
module MingletownSystemHelpers
  CONNECT = 30 # seconds; WebRTC between two headless browsers

  def log_in_as(name, password: nil)
    visit root_path
    fill_in "Name", with: name
    fill_in "Password", with: password if password # shows once the name turns out to be claimed
    click_on "Enter"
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
