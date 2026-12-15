require "application_system_test_case"

# Acceptance tests for phase 4 video: the pre-join check, click-to-call in Plaza,
# device controls mid-call, and the Meeting Room's room-wide call via portals.
# Chromium's fake camera/mic stand in for real devices.
class KenneyminiVideoTest < ApplicationSystemTestCase
  include KenneyminiSystemHelpers

  setup { plaza }

  test "the pre-join check previews devices, defaults to System default, and joins with camera and mic" do
    log_in_as "Alice"
    click_on "Enter Kenney Mini"
    choose "Knight", allow_label_click: true
    click_on "Enter Kenney Mini"

    within("dialog[open]", wait: KenneyminiSystemHelpers::WORLD_LOAD) do
      assert_select "Microphone", selected: "System default"
      assert_select "Camera", selected: "System default"
      assert_selector "select[data-kind=videoinput] option", minimum: 3 # System default + 2 fake cameras
      assert_selector "button[aria-pressed=true][aria-label='Microphone: on']", wait: 10
      assert_selector "button[aria-pressed=true][aria-label='Camera: on']"
    end
    click_on "Join now"

    assert_selector "#km-game[data-ready=true]", wait: KenneyminiSystemHelpers::WORLD_LOAD
    within(".mt-controls") do
      assert_selector "button[aria-pressed=true][aria-label='Microphone: on']"
      assert_selector "button[aria-pressed=true][aria-label='Camera: on']"
    end
  end

  test "click-to-call in Plaza: call, see each other, mute, switch camera, leave" do
    using_session(:alice) { enter_world_as "Alice", character: "Knight", media: :with_media }
    using_session(:bob) { enter_world_as "Bob", character: "Robot", media: :with_media }

    using_session(:alice) do
      assert_equal "explicit", find("#km-game")["data-video-mode"]
      click_on "Call Bob", wait: 10
      assert_selector tile("Bob"), wait: CONNECT
    end
    using_session(:bob) do
      assert_selector tile("Alice"), wait: CONNECT
      assert_selector "#km-roster li[data-username=Alice]", text: "On call"
    end

    using_session(:alice) do
      within(".mt-controls") do
        mic = find("button[aria-label='Microphone: on']")
        assert_icon_shown mic, "mic"
        mic.click
        # Off: pressed state, name, slashed icon and red fill all change together.
        mic = find("button[aria-pressed=false][aria-label='Microphone: off']")
        assert_icon_shown mic, "mic-off"
        assert_equal "rgb(217, 48, 37)", evaluate_script("getComputedStyle(arguments[0]).backgroundColor", mic)
      end
      within(".mt-controls") { click_on "Audio and video settings" }
      within("dialog[open]") do
        before = find(".mt-devices")["data-video-track"]
        # Options: System default, then the two fake cameras. Pick the one not in use.
        other = find_all("select[data-kind=videoinput] option").drop(1).map(&:text).find { |label| label != before }
        select other, from: "Camera"
        assert_selector ".mt-devices[data-video-track='#{other}']", wait: 10
        click_on "Done"
      end
    end

    using_session(:bob) do
      assert_selector "[data-tile=Alice][data-mic=false]", wait: 10
      assert_selector tile("Alice") # still connected after Alice switched cameras
    end

    using_session(:alice) { within(".mt-controls") { click_on "Leave call" } }
    using_session(:bob) do
      assert_no_selector "[data-tile=Alice]", wait: 10
      assert_selector "#km-roster li[data-username=Alice] button", text: "Call"
    end
  end

  test "the Meeting Room puts everyone in one call, and turns people away when full" do
    using_session(:alice) do
      enter_world_as "Alice", character: "Knight", media: :with_media
      take_portal "Meeting Room", to: "meeting-room"
      assert_equal "room", find("#km-game")["data-video-mode"]
    end
    using_session(:bob) do
      enter_world_as "Bob", character: "Robot", media: :with_media
      take_portal "Meeting Room", to: "meeting-room"
      assert_selector tile("Alice"), wait: CONNECT
    end
    using_session(:alice) { assert_selector tile("Bob"), wait: CONNECT }

    meeting_room.update!(capacity: 2)
    using_session(:carol) do
      enter_world_as "Carol", character: "Worker"
      find(".km-portal", text: "Meeting Room").click
      assert_selector "[role=alert]", text: "Meeting Room is full", wait: 30
      assert_current_path %r{/kenneymini/maps/plaza}
    end

    using_session(:bob) do
      take_portal "Plaza", to: "plaza"
      assert_no_selector ".mt-strip--others [data-tile]"
    end
    using_session(:alice) { assert_no_selector "[data-tile=Bob]", wait: 10 }
  end

  private

  def assert_icon_shown(button, name)
    shown = evaluate_script("[...arguments[0].querySelectorAll('svg')].filter((s) => getComputedStyle(s).display !== 'none').map((s) => s.dataset.icon)", button)
    assert_equal [ name ], shown
  end
end
