require "application_system_test_case"

# Onboarding (plans/2026-12-22-1-simpler-onboarding.md): a new name types its
# name, presses Enter and is in Kenney Mini Town's Welcome room, with a sign
# that links to the world list, Security to talk to (a pretend call), and the
# door to the Plaza at the far end.
class KenneyminiWelcomeTest < ApplicationSystemTestCase
  include KenneyminiSystemHelpers
  include AxeHelpers

  WELCOME = "/kenneymini/spaces/town/maps/welcome".freeze

  setup { town }

  def arrive(name = "Lena")
    visit root_path
    find_field("Name").send_keys(name, :enter)
    assert_current_path WELCOME, wait: 10
    assert_selector "#km-game[data-ready=true]", wait: WORLD_LOAD
  end

  test "a new name is straight in, with a character, and the sign by the door links to the world list" do
    arrive
    assert_no_selector "dialog[open]" # nothing to choose first: no character picker, no camera check
    character = player("Lena").character
    assert Kenneymini::Character.valid?(character)
    assert_not_equal Kenneymini::Character::SECURITY, character

    assert_selector "[data-testid=action-prompt]", text: /Space\s+Read the banner/
    press :space
    within("dialog[data-testid=sign][open]") do
      assert_text "Welcome to Mingle Town!"
      click_on "Choose a world"
    end
    assert_selector "h1", text: "Choose a world"
  end

  test "talking to Security: asked for the camera, a call with Security's picture and yours, and what they say; Leave call ends it" do
    arrive
    talk_to_security("Lena")
    answer_media_prompt with: :media, call_with: "Security"

    assert_selector tile("Security"), text: "Security (not a real person)"
    assert_selector "[data-tile=Lena]", text: "Lena (you)"
    assert_equal "true", find(tile("Security"))["data-camera"]
    within("[data-testid=npc-words]") do
      assert_selector "h2", text: "Security says"
      assert_text "I'm not a real person, but most characters you meet here are."
    end
    assert_announced "Security is on video. They're not a real person."
    assert_equal "explicit", find("#km-game")["data-video-mode"], "click to talk: walking near starts nothing"

    within(".mt-controls") { click_on "Leave call" }
    assert_no_selector tile("Security")
    assert_no_selector "[data-testid=npc-words]", visible: :all
    assert_announced "Call with Security ended."
  end

  test "the door at the far end goes to the Plaza, which has a Welcome door back" do
    arrive
    take_portal "Plaza", to: "plaza"
    assert_selector ".km-portal", text: "Welcome"
    take_portal "Welcome", to: "welcome"
  end
end
