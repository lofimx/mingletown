require "application_system_test_case"

# Pictures of what's said (plans/2026-12-26-3-pictures.md), in a real browser
# with OpenRouter faked: the window beside whoever you talk to.
class PaliPicturesTest < ApplicationSystemTestCase
  include PaliSystemHelpers
  include PaliQuestSteps
  include AxeHelpers

  setup do
    pali_space
    Pali::NpcReplyJob.enable_test_adapter(ActiveJob::QueueAdapters::InlineAdapter.new)
    enter_pali_as "Alice"
  end

  teardown { Pali::NpcReplyJob.disable_test_adapter }

  def picture(model) = "[data-testid=picture][data-picture='#{model}'][data-live=true]"

  test "what someone talks about is shown, one at a time, and can be heard; verbs are acted out" do
    reply = npc_reply([ [ "J'", "I" ], [ "aime", "like" ], [ "manger", "to eat" ], [ "gâteau", "cake" ], [ "Noisette", "Hazelnut" ], [ "voilà", "there" ] ])
    with_chatty_open_router(scripted("Pompon" => [ reply, npc_reply([ [ "Bonjour", "hello" ] ]) ])) do
      stand "Alice", 8, 8, Math::PI, map: "lapin-perdu"
      press :space
      within "dialog[data-testid=conversation][open]" do
        assert_no_selector "[data-testid=picture]"
        pali_reply "Bonjour", language: "French"
        assert_selector picture("characters/npc/ga_noisette"), wait: 20
        assert_button "Hear: Noisette"
        click_on "Next picture"
        assert_selector picture("pictures/gateau"), wait: 20
        assert_selector "canvas[role=img][aria-label='Picture: a cake'][data-drawn=true]"
        assert_selector "button [lang=fr-FR]", text: "un gâteau"
        sleep 0.5
        page.save_screenshot(Rails.root.join("tmp/picture.png").to_s)
        click_on "Next picture"
        assert_selector "#{picture("interact-right")} canvas[data-drawn=true]", wait: 20
        assert_button "Hear: manger"
        sleep 0.5
        page.save_screenshot(Rails.root.join("tmp/picture-verb.png").to_s)

        click_on "gâteau", exact: true # looked up: its picture again
        assert_selector picture("pictures/gateau"), wait: 20
        assert_no_button "Next picture"
        press :escape
        pali_reply "Merci", language: "French"
        assert_selector ".pl-talk__line--npc", text: "Bonjour"
        assert_selector picture("pictures/gateau") # nothing new to show: it stays
      end
      assert_accessible within: "dialog[data-testid=conversation]"
      page.current_window.resize_to(390, 844)
      sleep 0.5
      page.save_screenshot(Rails.root.join("tmp/picture-phone.png").to_s)
      assert_accessible within: "dialog[data-testid=conversation]"
      page.current_window.resize_to(1280, 800)
      page.current_window.resize_to(320, 640)
      assert_equal 0, evaluate_script("document.querySelector('dialog[open]').scrollWidth - document.querySelector('dialog[open]').clientWidth")
      page.save_screenshot(Rails.root.join("tmp/picture-small.png").to_s)
    end
  ensure
    page.current_window.resize_to(1280, 800)
  end
end
