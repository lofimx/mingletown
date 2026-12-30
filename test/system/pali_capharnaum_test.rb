require "application_system_test_case"

# Capharnaüm and the mountain (plans/2026-12-25-insomnia-capharnaum.md) in a
# real browser, with OpenRouter faked: the toll and the passport, the
# bookshops, choosing a weapon, the caves' gates, the bells, and peace with
# the great dragon.
class PaliCapharnaumTest < ApplicationSystemTestCase
  include PaliSystemHelpers
  include PaliQuestSteps
  include AxeHelpers

  SOUTH, NORTH, WEST, EAST = 0.0, Math::PI, -Math::PI / 2, Math::PI / 2
  VERDICT = { seen: "A white goat on a mountain.", fit: true, fits_story: true, comment: "Quelle belle chèvre !", comment_english: "What a lovely goat!" }.freeze

  setup do
    pali_space
    Pali::NpcReplyJob.enable_test_adapter(ActiveJob::QueueAdapters::InlineAdapter.new)
  end

  teardown { Pali::NpcReplyJob.disable_test_adapter }

  def dream(*items, coins: 0)
    enter_pali_as "Alice"
    items.each { alice.keep(it) }
    alice.update!(coins:)
  end

  def alice = pali_player("Alice")

  def assert_fits
    assert page.evaluate_script("document.documentElement.scrollWidth <= innerWidth"), "sideways scrolling at #{page.current_window.size.first}"
  end

  def sheet(id) = "dialog[data-testid=#{id}][open]"

  test "the guards sell a passport for twenty coins, and the gate opens" do
    sold = npc_reply([ [ "Tampon !", "stamp" ] ], [ { type: "give_item", item: "passeport" } ])
    with_chatty_open_router(scripted("Garde-à-Vous" => [ sold ])) do
      dream coins: 22
      stand("Alice", 17, 9, NORTH, map: "portes")
      assert_selector "button[data-portal=bazar]", text: "🔒"
      talk("Un passeport, s'il vous plaît", language: "French") do
        assert_selector "[role=log]", text: /You pay 20 gold coins\. Garde-à-Vous gives you a passport/
      end
      assert_equal [ 2, true ], [ alice.reload.coins, alice.carries?("passeport") ]
      assert_selector "button[data-portal=bazar]", text: "→"
    end
  end

  test "typing a passage on the stage wins the book of riddles; it works on a phone" do
    with_open_router(scripted({})) { recite }
  end

  def recite
    dream
    [ [ 390, 844 ], [ 320, 640 ] ].each do |width, height|
      page.current_window.resize_to(width, height)
      stand("Alice", 14, 8, NORTH, map: "ruelles")
      press :space
      assert_fits
      assert_accessible within: "dialog[data-testid=recital]"
      page.save_screenshot(Rails.root.join("tmp/recital-#{width}.png").to_s)
    end
    within sheet("recital") do
      choose "La Cigale et la Fourmi", allow_label_click: true
      fill_in "Ou écris-le", with: Pali::Library.passage("cigale").text
      click_on "Présenter"
      assert_selector "[role=status]", text: "Accuracy: 100%. The crowd loves it!"
    end
    assert_selector "[data-testid=quest-card]", text: "Read it like you mean it"
    assert alice.reload.carries?("enigmes")
  end

  test "the goat's story, read by keyboard to its end; then drawn, hung and taken down" do
    fake = FakeOpenRouter.new.on("models", body: { data: [] }).on("chat/completions", body: { choices: [ { message: { content: VERDICT.to_json } } ], usage: { cost: 0.0001 } })
    with_open_router(fake) do
      dream
      stand("Alice", 20, 6, NORTH, map: "ruelles")
      press :space
      assert_selector sheet("story"), text: "Monsieur Seguin aime beaucoup ses chèvres."
      assert_accessible within: "dialog[data-testid=story]"
      10.times { press :enter } # Next has the focus
      assert_selector sheet("story"), text: "De quoi parle cette histoire, pour toi ?"
      page.save_screenshot(Rails.root.join("tmp/story.png").to_s)
      press :escape
      assert_no_selector sheet("story")
      assert_equal 1, Pali::QuestState.find_by!(player: alice, quest: "ga_chevre").step

      stand("Alice", 20, 9, NORTH, map: "ruelles")
      press :space
      within sheet("drawing") do
        click_on "Accrocher mon dessin"
        assert_selector "[role=status]", text: "still blank"
        choose "rouge", allow_label_click: true, visible: :all
        paper = find("canvas")
        drag_on(paper, dx: 80, dy: 40)
        assert_accessible within: "dialog[data-testid=drawing]"
        page.save_screenshot(Rails.root.join("tmp/drawing.png").to_s)
        click_on "Accrocher mon dessin"
        assert_selector "[role=status]", text: "It's on the wall!"
      end
      assert_selector "[data-testid=quest-card]", text: "Monsieur Seguin's goat"
      assert alice.reload.carries?("clochette")
      press :escape

      stand("Alice", 21, 7, EAST, map: "ruelles")
      press :space
      within sheet("gallery") do
        picture = find("img[alt='A white goat on a mountain.']")
        assert_equal 800, wait_for { picture.evaluate_script("this.complete && this.naturalWidth").then { it if it && it > 0 } }
        assert_text "Alice"
        assert_accessible within: "dialog[data-testid=gallery]"
        page.save_screenshot(Rails.root.join("tmp/gallery.png").to_s)
        click_on "Décrocher"
        click_on "Vraiment décrocher ?"
        assert_text "The wall is empty"
      end
      assert_equal 0, Pali::Drawing.hung.count
    end
  end

  test "the drawing board fits a phone, and words will do instead" do
    fake = FakeOpenRouter.new.on("models", body: { data: [] }).on("chat/completions", body: { choices: [ { message: { content: VERDICT.to_json } } ], usage: { cost: 0.0001 } })
    with_open_router(fake) do
      dream
      [ [ 390, 844 ], [ 320, 640 ] ].each do |width, height|
        page.current_window.resize_to(width, height)
        stand("Alice", 20, 9, NORTH, map: "ruelles")
        press :space
        assert_selector sheet("drawing")
        assert_fits
        page.save_screenshot(Rails.root.join("tmp/drawing-#{width}.png").to_s)
      end
      within sheet("drawing") do
        fill_in "Ou dis-le avec des mots", with: "La liberté."
        click_on "Accrocher mes mots"
        assert_selector "[role=status]", text: "It's on the wall!"
      end
      assert_equal "La liberté.", Pali::Drawing.hung.sole.words
    end
  end

  test "choosing which weapon to hold, in the bag" do
    dream "baton", "epee"
    stand("Alice", 2, 9, EAST, map: "pont")
    pali_character "Bag" do
      find("button[data-hold=baton]").click
      assert_selector "button[data-hold=baton][aria-pressed=true]:focus"
      assert_selector "button[data-hold=epee][aria-pressed=false]"
      assert_accessible within: "dialog[data-testid=character]"
      assert_equal "baton", alice.reload.wielding
      find("button[data-hold=baton]").click
      assert_selector "button[data-hold=baton][aria-pressed=false]"
    end
  end

  test "a gate in the caves opens when its guard is beaten" do
    dream "lumiere"
    stand("Alice", 6, 9, EAST, map: "grottes")
    press :space
    assert_text "The iron gate is locked" # on screen: a bat's bite may be the last thing announced
    2.times do
      find("[data-testid=magic]").click
      find("[data-spell=lumiere]").click
      sleep 1.2 # one spell a second
    end
    assert_text(/the way is open/)
    stand("Alice", 6, 9, EAST, map: "grottes") # for good
    press :space
    assert_no_selector "[data-testid=action-prompt]", text: /gate/
    assert_accessible
  end

  test "the bells, rung in their order, open the stone door" do
    dream
    stand("Alice", 10, 11, NORTH, map: "escaliers")
    assert_text "Alice (you)" # connected: until then, there's nobody to ring it for
    walk_and_ring(10, "bell rings")
    walk_and_ring(17, "bell rings")
    walk_and_ring(6, "stone door grinds open")
    assert Pali::Deed.exists?(player: alice, x: 12, z: 8, kind: "cleared")
  end

  test "the great dragon, worn out, makes peace: her crown, and someone to talk to" do
    dream "grande-paix", "glace"
    Pali::Deed.note(alice, pali_map("antre"), 13, 9, "wounded", wounds: 11)
    stand("Alice", 9, 9, EAST, map: "antre")
    assert_no_selector ".pl-label", text: "Graoully", visible: true
    find("[data-testid=magic]").click
    fill_in "Ou dis-en un", with: "Faisons la paix, grand dragon !"
    within("dialog[data-testid=spells]") { click_on "Dire" }
    assert_selector "[data-testid=quest-card]", text: "Peace, great dragon", visible: :all # it closes itself after 6 s, sooner than a busy computer looks
    assert alice.reload.carries?("couronne")
    assert_selector ".pl-label", text: "Graoully"
    assert_no_selector "[data-testid=attack]"
  end

  private

  def wait_for(seconds = 5)
    until (found = yield) || (seconds -= 0.1) <= 0 do sleep 0.1 end
    found
  end

  # Along the row before the bells to +x+, and rings the one there (they're remembered only while you stay on the map).
  # By clicking: that stops at the cell however slow the frames are; held keys walk past it on a busy computer.
  def walk_and_ring(x, heard)
    until (left = x - pali_cell.split(",").first.to_i).zero?
      cells = left.clamp(-6, 7) # what the screen has room for
      to = x - left + cells
      click_at pali_canvas, dx: 63 * cells, dy: 36 * cells # the camera is isometric, and Alice in the middle
      assert_selector "#pl-game[data-self-cell='#{to},11']", wait: 20
      sleep 1 # the camera catches up
    end
    assert_selector "[data-testid=action-prompt]", text: /Ring the #{{ 10 => "sun", 17 => "moon", 6 => "star" }.fetch(x)} bell/i
    press :space
    assert_announced(/#{heard}/)
  end
end
