require "application_system_test_case"

# The witch's castle in a real browser: over the drawbridge and in, up the
# ladder, down the zipline, on to the high table, a book read, clothes made,
# a chest filled, and a friend's castle visited.
class PaliCastleTest < ApplicationSystemTestCase
  include PaliSystemHelpers
  include PaliQuestSteps
  include AxeHelpers

  SOUTH, NORTH, WEST, EAST = 0.0, Math::PI, -Math::PI / 2, Math::PI / 2

  setup { pali_space }

  def dream(*items, name: "Alice")
    enter_pali_as name
    items.each { pali_player(name).keep(it) }
  end

  def prompt(text) = assert_selector("[data-testid=action-prompt]", text:)

  def on_map(slug) = assert_selector("#pl-game[data-map-slug='#{slug}'][data-ready=true]", wait: PALI_LOAD)

  test "the lever, the drawbridge, and in at the door; past the castle, too, without going in" do
    dream
    stand("Alice", 13, 9, NORTH, map: "chateau")
    assert_selector "button[data-portal=montagne]"
    prompt "Pull the lever"
    press :space
    assert_announced "Creak, creak… The drawbridge comes down."
    assert_accessible
    find("button[data-portal=chateau-bottes]").click
    on_map "chateau-bottes"
    assert_no_selector "button[data-portal=chateau-grotte]", visible: :all
    wait_until { Pali::Castle.of(pali_player("Alice")).rooms == %w[ chateau-bottes ] } # noted once the page is connected
  end

  test "up the ladder for the dried flower, sliding along the shelves, and down again" do
    dream
    stand("Alice", 9, 7, NORTH, map: "chateau-bottes")
    prompt "Climb the rolling ladder"
    press :space
    assert_selector "[data-testid=ladder]"
    assert_accessible within: "[data-testid=ladder]"
    2.times { within("[data-testid=ladder]") { click_on "À droite" } }
    prompt(/dried flower/i)
    press :space
    assert_announced(/You have a dried flower/)
    2.times { within("[data-testid=ladder]") { click_on "Descendre" } }
    assert_no_selector "[data-testid=ladder]"
    assert_selector "#pl-game[data-self-cell='11,7']"
    assert pali_player("Alice").carries?("fleur-sechee")
    wait_until { pali_player("Alice").z == 7.0 } # where you can stand, should you come back
  end

  test "down the zipline to the kitchen, onto the cushion, and up to the high table for a pretzel" do
    dream
    stand("Alice", 17, 9, EAST, map: "chateau-bottes")
    prompt "Ride the zipline"
    press :space
    within "dialog[data-testid=ways][open]" do
      assert_accessible within: "dialog[data-testid=ways]"
      click_on "La cuisine de la sorcière"
    end
    on_map "chateau-cuisine"
    assert_announced(/Boing! You land on the green cushion/)
    stand("Alice", 9, 9, NORTH, map: "chateau-cuisine")
    prompt "Jump on the trampoline"
    press :space
    assert_selector "#pl-game[data-self-cell='13,8']"
    wait_until { pali_player("Alice").then { [ it.x, it.z ] } == [ 13.0, 8.0 ] }
    stand("Alice", 15, 7, EAST, map: "chateau-cuisine")
    prompt(/broomstick pretzel/i)
    press :space
    assert_announced(/You have a.*pretzel/)
    assert_accessible
  end

  test "down from the high table: off any edge, by its springboard, and by tapping somewhere on the floor" do
    dream
    onto_table = -> { stand("Alice", 13, 8, EAST, map: "chateau-cuisine") }
    %i[ arrow_left arrow_down arrow_up arrow_right ].each do |key|
      onto_table.call
      off_table { key_down(key) }
      key_up(key)
    end
    onto_table.call
    off_table { find("button[data-portal=chateau-jardin]").click }
    stand("Alice", 13, 8, WEST, map: "chateau-cuisine")
    prompt "Jump off the springboard"
    press :space
    assert_selector "#pl-game[data-self-cell='8,11']"
  end

  test "and from the ledge in the secret cave" do
    dream
    Pali::Deed.create!(player: pali_player("Alice"), map_slug: "chateau-bottes", **Pali::SeedMap.draw("chateau-bottes")["objects"].find { it["bar"] }.slice("x", "z").symbolize_keys, kind: "cleared")
    stand("Alice", 15, 6, SOUTH, map: "chateau-grotte")
    key_down(:arrow_down)
    wait_until(timeout: 15) { pali_player("Alice").z >= 8 }
    key_up(:arrow_down)
  end

  # Does the block, and waits until they're on the kitchen's floor (or already through a door).
  def off_table
    yield
    wait_until(timeout: 15) { pali_player("Alice").then { it.map.slug != "chateau-cuisine" || !(it.x.round.between?(12, 16) && it.z.round.between?(6, 9)) } }
  end

  test "under reduced motion, the slide is only a few words, and so is the trampoline" do
    emulate_media :light
    dream
    stand("Alice", 15, 11, NORTH, map: "chateau-chambre")
    prompt "Go down the slide"
    press :space
    within("dialog[data-testid=ways][open]") { click_on "Les toilettes rigolotes" }
    assert_no_selector "[data-testid=glide]"
    on_map "chateau-toilettes"
  end

  test "a book: read by typing, helped on after two tries, and yours at the end, with its magic word" do
    dream
    Pali::BookReading.create!(player: pali_player("Alice"), book: "chene", page: 6)
    stand("Alice", 9, 10, NORTH, map: "chateau-livres")
    prompt "Read in the reading chair"
    press :space
    within "dialog[data-testid=library][open]" do
      assert_selector "[data-book]", count: 5
      assert_accessible within: "dialog[data-testid=library]"
      find("[data-book=chene]").click
      assert_selector ".pl-castle__text[lang=fr]", text: "Le roseau plie. Le chêne tombe !"
      assert_no_selector "button", text: "Continuer"
      2.times do
        fill_in "Ou écris-la", with: "bonjour"
        click_on "Envoyer"
        assert_selector "[role=status]", text: "Almost!"
      end
      assert_accessible within: "dialog[data-testid=library]"
      click_on "Continuer"
      assert_selector ".pl-castle__text", text: "Le petit roseau est encore là."
      fill_in "Ou écris-la", with: "le petit roseau est encore la"
      click_on "Envoyer"
    end
    assert_selector "[data-testid=quest-card]", text: "The Oak and the Reed"
    assert_accessible within: "[data-testid=quest-card]"
    assert pali_player("Alice").carries_all?(%w[ livre-chene grand-vent ])
  end

  test "clothes from the sewing table, by pressing words" do
    dream
    stand("Alice", 9, 10, NORTH, map: "chateau-bottes")
    prompt "Make clothes at the sewing table"
    press :space
    within "dialog[data-testid=sewing][open]" do
      assert_accessible within: "dialog[data-testid=sewing]"
      [ "un chapeau", "vert", "avec des étoiles" ].each { click_on it, exact: true }
      assert_field "Je voudrais…", with: "un chapeau vert avec des étoiles"
      click_on "Coudre"
    end
    assert_announced "You're wearing a witch's hat in green with stars."
    assert_equal "chapeau", pali_player("Alice").outfit.dig("head", "piece")
  end

  test "the chest, once the castle's yours; on a phone" do
    page.current_window.resize_to(320, 640)
    dream "bretzel"
    Pali::Castle.of(pali_player("Alice")).update!(won_at: Time.current)
    stand("Alice", 15, 6, NORTH, map: "chateau-chambre")
    press :space
    within "dialog[data-testid=storage][open]" do
      assert_accessible within: "dialog[data-testid=storage]"
      find("[data-thing=bretzel]").click
      assert_selector "ul[aria-labelledby=pl-storage-inside] [data-thing=bretzel]"
      assert_selector "ul[aria-labelledby=pl-storage-bag]", text: "Rien."
    end
    assert page.evaluate_script("document.documentElement.scrollWidth <= innerWidth"), "sideways scrolling"
  end

  test "toys: the lever in the silly toilet, and the powder that shows the secret way" do
    dream "poudre"
    Pali::QuestState.create!(player: pali_player("Alice"), quest: "ga_passage", step: 2)
    stand("Alice", 12, 6, NORTH, map: "chateau-toilettes")
    press :space
    assert_announced(/Toilet paper of every colour/)
    stand("Alice", 5, 9, WEST, map: "chateau-bottes")
    prompt(/hollow wall/)
    press :space
    assert_selector "[data-testid=quest-card]", text: "The secret passage"
    press :escape
    find("button[data-portal=chateau-grotte]").click
    on_map "chateau-grotte"
    assert_announced(/Down the pole/)
  end
end
