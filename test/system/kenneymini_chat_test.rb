require "application_system_test_case"

# Phase 5 chat: rooms, unread/mention badges, @name DMs (online and offline),
# call threads and their archives, phones, and DM locks.
class KenneyminiChatTest < ApplicationSystemTestCase
  include KenneyminiSystemHelpers

  setup do
    plaza
    Kenneymini::Player.for(username("Carol")).update!(character: "character-worker") # known, but offline
  end

  test "world chat: messages arrive live, the chat button and room show unread counts, reading clears them" do
    using_session(:alice) { enter_world_as "Alice", character: "Knight" }
    using_session(:bob) do
      enter_world_as "Bob", character: "Robot"
      open_chat
      open_room "Everyone"
      say "hello everyone"
    end

    using_session(:alice) do
      assert_selector "[data-testid=chat-button] .km-badge", text: "1", wait: 10
      open_chat
      assert_selector ".km-chat__room-item[aria-label='Everyone, 1 unread']"
      assert_selector ".km-chat__room-item", text: "Plaza" # the map room
      open_room "Everyone"
      assert_selector ".km-chat__message", text: "hello everyone"
      assert_no_selector "[data-testid=chat-button] .km-badge", visible: true
    end
  end

  test "direct messages by @name, to someone online or offline, with autocomplete" do
    using_session(:alice) { enter_world_as "Alice", character: "Knight" }
    using_session(:bob) do
      enter_world_as "Bob", character: "Robot"
      open_chat
      click_on "New message"
      fill_in "Send a direct message to", with: "@ca"
      within(".km-autocomplete") { assert_selector "li", text: "@Carol" ; assert_text "offline" }
      find(".km-autocomplete li", text: "@Carol").click
      assert_selector ".km-chat__title", text: "Carol"
      say "see you later"
      assert_selector ".km-chat__message", text: "see you later"

      click_on "Back to rooms"
      click_on "New message"
      fill_in "Send a direct message to", with: "@al"
      find(".km-autocomplete li", text: "@Alice").click
      say "psst, Alice"
    end

    using_session(:alice) do
      assert_selector "[data-testid=chat-button] .km-badge", text: "1", wait: 10
      open_chat
      open_room "Bob", section: "dms"
      assert_selector ".km-chat__message", text: "psst, Alice"
    end
    assert_equal 1, Kenneymini::ChatMessage.where(room_key: "dm:bob|carol").count
  end

  test "@mentions autocomplete in the composer and flag the room for the person mentioned" do
    using_session(:alice) { enter_world_as "Alice", character: "Knight" }
    using_session(:bob) do
      enter_world_as "Bob", character: "Robot"
      open_chat
      open_room "Everyone"
      composer.send_keys("hey @Al")
      find(".km-autocomplete li", text: "@Alice").click
      assert_equal "hey @Alice ", composer.value
      composer.send_keys("look!", :enter)
      assert_selector ".km-chat__message .km-mention", text: "@Alice"
    end
    using_session(:alice) do
      assert_selector "[data-testid=chat-button] .km-badge--mention", wait: 10
      open_chat
      assert_selector ".km-chat__room-item[aria-label='Everyone, 1 unread, mentions you']"
      open_room "Everyone"
      assert_selector ".km-chat__message--mentions-me", text: "look!"
    end
  end

  test "a call gets its own chat thread, which becomes a read-only archive when the call ends" do
    using_session(:alice) { enter_world_as "Alice", character: "Knight", media: :with_media }
    using_session(:bob) { enter_world_as "Bob", character: "Robot", media: :with_media }
    using_session(:alice) do
      click_on "Call Bob", wait: 10
      assert_selector tile("Bob"), wait: CONNECT
      open_chat
      open_room "Call with Bob", section: "calls", wait: 10
      say "call notes"
    end
    using_session(:bob) do
      open_chat
      open_room "Call with Alice", section: "calls", wait: 10
      assert_selector ".km-chat__message", text: "call notes", wait: 10
    end

    using_session(:alice) do
      within(".mt-controls") { click_on "Leave call" }
      assert_selector ".km-chat__title", text: "Call with Bob"
      assert_text "This call has ended", wait: 10
      assert_no_selector ".km-chat__composer", visible: true
      click_on "Back to rooms"
      assert_selector ".km-chat__room-item", text: "Call with Bob (ended)"
    end
    assert Kenneymini::CallThread.last.participants.sort == %w[ Alice Bob ]
  end

  test "on a phone, chat is a full-screen sheet with a back button" do
    page.current_window.resize_to(390, 844)
    enter_world_as "Alice", character: "Knight"
    open_chat
    rect = evaluate_script("JSON.stringify(document.getElementById('km-chat').getBoundingClientRect())").then { JSON.parse(it) }
    viewport = evaluate_script("[window.innerWidth, window.innerHeight]")
    assert_in_delta viewport[0], rect["width"], 1
    assert_in_delta viewport[1], rect["height"], 2

    open_room "Everyone"
    say "from my phone"
    assert_selector ".km-chat__message", text: "from my phone"
    click_on "Back to rooms"
    assert_selector ".km-chat__room-item", text: "Everyone"
    click_on "Close chat"
    assert_no_selector "#km-chat", visible: true
  ensure
    page.current_window.resize_to(1280, 800)
  end

  test "an unclaimed name's DMs stay with the browser that first used them" do
    Kenneymini::Player.for(username("Bob")).update!(character: "character-robot")
    using_session(:first_browser) do
      enter_world_as "Alice", character: "Knight"
      open_chat
      click_on "New message"
      fill_in "Send a direct message to", with: "@bo"
      find(".km-autocomplete li", text: "@Bob").click
      say "private"
      click_on "Close chat"
      click_on "Menu"
      click_on "Leave Kenney Mini"
      click_on "Log out"
    end
    using_session(:second_browser) do
      log_in_as "Alice"
      click_on "Enter Kenney Mini"
      join :without_media
      open_chat
      assert_text "Direct messages for this name belong to another browser"
      assert_no_selector ".km-chat__room-item", text: "Bob"
    end
  end

  test "DM notifications are an opt-in switch in the menu, off by default" do
    enter_world_as "Alice", character: "Knight"
    click_on "Menu"
    assert_selector "[role=switch][aria-checked=false]", text: "DM notifications"
  end

  private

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
end
