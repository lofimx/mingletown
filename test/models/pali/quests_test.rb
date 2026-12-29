require "test_helper"

class Pali::QuestsTest < ActiveSupport::TestCase
  setup { @player = Pali::Player.for(username("Rae")) }

  def persona(id) = Pali::Persona.fetch(id)

  # An NPC's line proposing +events+ (given as [type, {fields}]).
  def answer(npc, *events, language: "pi")
    conversation = Pali::Conversation.with(@player, persona(npc))
    conversation.utterances.create!(speaker: "learner", language:, text: "Kahaṃ ajā?")
    conversation.utterances.create!(speaker: "npc", language:, text: "Khette.", cost: 0.002,
                                    events: events.map { |type, fields| { "type" => type, **(fields || {}).stringify_keys } })
  end

  def quests(llm: nil) = Pali::Quests.new(@player.reload, llm:)

  def state(quest) = @player.quest_states.find_by(quest:)

  def verdict(done) = { done:, reason: "because" }.to_json

  test "every quest is well formed: its people live in its era, its items exist, its events are Reply's" do
    Pali::Quest.all.each do |quest|
      assert quest.starts.any? || quest.steps.first.action, "#{quest.id}: somebody starts it, or you do"
      quest.people.each { assert_equal quest.era, persona(it).era, "#{quest.id}: #{it}" }
      quest.steps.each do |step|
        at = "#{quest.id}/#{step.id}"
        assert(step.action || step.npcs.any?, "#{at} is finished by someone or something")
        assert_empty step.events - Pali::Reply::EVENTS.keys, at
        [ *step.takes, step.gives ].compact.each { assert Pali::Catalogue.item(it), "#{at}: #{it}" }
        assert step.tell, "#{at} tells its NPCs what to do" if step.npcs.any?
      end
      assert_not quest.steps.last.optional, quest.id
    end
  end

  test "before the goat is found: Nandā asks for help, the farmer knows where she is" do
    scene = quests.scene(persona("daughter"))
    assert_match "Kāḷī the goat is lost", scene
    assert_match "Nandā's black goat Kāḷī is lost", quests.scene(persona("farmer"))
    assert_nil quests.scene(persona("elder_monk")), "the monks have no part in it"
  end

  test "asking the farmer is judged, and passes only if the judge agrees" do
    llm = ScriptedLlm.new(verdict(false), verdict(true))
    no = quests(llm:).apply(answer("farmer", [ "step_done", { quest: "goat", step: "ask" } ]))
    assert_empty no
    assert_nil state("goat")

    proposed = answer("farmer", [ "step_done", { quest: "goat", step: "ask" } ])
    yes = quests(llm:).apply(proposed)
    assert_equal [ [ "goat", "ask", false, [], [] ] ], yes.map { it.to_h.values_at(:quest, :step, :done, :given, :taken) }
    assert_equal 1, state("goat").step
    assert_equal "deepseek/deepseek-v4.1-flash-1214", llm.calls.last.model
    assert_match "where the goat is", llm.calls.last.messages.last[:content]
    assert_match "Learner: Kahaṃ ajā?", llm.calls.last.messages.last[:content]
    assert_in_delta 0.004, proposed.reload.cost.to_f, 0.0001, "the judge's cost is the reply's"
  end

  test "without a judge, a step that needs one isn't done" do
    assert_empty quests.apply(answer("farmer", [ "step_done", { quest: "goat", step: "ask" } ]))
  end

  test "leading Kāḷī passes the optional asking by, and puts her in your bag" do
    outcome = quests.act("take", item: "goat")
    assert_equal [ "goat", "find", [ "goat" ] ], [ outcome.quest, outcome.step, outcome.given ]
    assert_equal 2, state("goat").step
    assert_equal [ "goat" ], @player.bag
    assert_nil quests.act("take", item: "goat"), "only once"
  end

  test "bringing Kāḷī back: Nandā takes her, and Bhaddā's bowl follows in the same reply" do
    quests.act("take", item: "goat")
    scene = quests.scene(persona("daughter"))
    assert_match "come back leading Kāḷī", scene
    assert_match "Then: Kāḷī is home", scene
    assert_match "The learner is carrying: Kāḷī, Nandā's black goat, on a rope.", scene

    outcomes = quests.apply(answer("daughter", [ "step_done", { quest: "goat", step: "bring" } ], [ "give_item", { item: "bowl" } ]))
    assert_equal [ [ "bring", [], [ "goat" ], false ], [ "thanks", [ "bowl" ], [], true ] ],
                 outcomes.map { it.to_h.values_at(:step, :given, :taken, :done) }
    assert_equal [ "bowl" ], @player.reload.bag
    assert state("goat").done?
    assert_match "safely home", quests.scene(persona("potter"))
    assert_equal "a clay bowl from Bhaddā the potter's wheel", quests.scene(persona("farmer")).split(": ").last.delete_suffix(".")
  end

  # Rae says +text+ to +npc+ in French, and they answer (with +events+).
  def french(npc, text, *events, status: "ok")
    conversation = Pali::Conversation.with(@player, persona(npc))
    conversation.utterances.create!(speaker: "learner", language: "fr", text:)
    conversation.utterances.create!(speaker: "npc", language: "fr", text: "Oh !", status:, events: events.map { |type, fields| { "type" => type, **(fields || {}).stringify_keys } })
  end

  test "an easy step is done by any real answer: no event, no judge" do
    asked = quests.apply(french("ga_pompon", "Bonjour"))
    assert_equal [ [ "ga_lapin", "ask", [ 1, 3 ] ] ], asked.map { it.to_h.values_at(:quest, :step, :progress) }
    assert_empty quests.apply(french("ga_pompon", "Oui")), "Noisette's step isn't Pompon's"
    assert_equal [ "find" ], quests.apply(french("ga_noisette", "chat")).map(&:step)
    told = quests.apply(french("ga_biscotte", "là")).sole
    assert_equal [ "tell", true, %w[ cle-barriere ] ], [ told.step, told.done, told.given ]
  end

  test "an easy step isn't done in English, nor when nobody really answered" do
    assert_empty quests.apply(french("ga_pompon", "hello", [ "english" ]))
    assert_empty quests.apply(french("ga_pompon", "Bonjour", status: "fallback"))
    assert_empty quests.apply(french("ga_pompon", "Bonjour", status: "tired"))
    assert_nil state("ga_lapin")
  end

  test "Églantine takes the mint whatever the learner says, though her answer proposes nothing" do
    @player.keep("menthe")
    assert_equal [ "ask" ], quests.apply(french("ga_eglantine", "Bonjour")).map(&:step)
    done = quests.apply(french("ga_eglantine", "voilà la mante")).sole
    assert_equal [ "bring", true, %w[ the ], %w[ menthe ] ], done.to_h.values_at(:step, :done, :given, :taken)
  end

  test "what's held out is taken at once, even before it was asked for, and by somebody tired" do
    @player.keep("menthe")
    outcomes = quests.apply(french("ga_eglantine", "Voici de la menthe !", status: "tired"), gift: Pali::Gift.of("menthe"))
    assert_equal %w[ ask bring ], outcomes.map(&:step)
    assert_equal [ "the" ], @player.reload.bag
  end

  test "what's held out to somebody who doesn't want it, or still wants more, stays in the bag" do
    %w[ menthe baguette ].each { @player.keep(it) }
    assert_empty quests.apply(french("ga_levain", "Voici !", [ "english" ]), gift: Pali::Gift.of("menthe"))
    quests.apply(french("ga_mirabelle", "Voici une baguette !"), gift: Pali::Gift.of("baguette"))
    assert_equal %w[ menthe baguette ], @player.reload.bag
    assert_match "what else you still need", quests.scene(persona("ga_mirabelle"), gift: Pali::Gift.of("baguette"))
    assert_match "as you hoped: take it", quests.scene(persona("ga_eglantine"), gift: Pali::Gift.of("menthe"))
  end

  test "an event is refused if it's not the NPC's to give, not yet, or the item isn't there" do
    assert_empty quests.apply(answer("daughter", [ "step_done", { quest: "goat", step: "bring" } ])), "not found yet"
    assert_empty quests.apply(answer("daughter", [ "give_item", { item: "bowl" } ])), "not yet"
    quests.act("take", item: "goat")
    assert_empty quests.apply(answer("farmer", [ "step_done", { quest: "goat", step: "bring" } ])), "not the farmer's"
    @player.hand_over("goat")
    assert_empty quests.apply(answer("potter", [ "ask_for", { item: "goat" } ])), "no goat to take"
    assert_empty quests.apply(answer("potter", [ "point_to", { place: "well" } ], [ "english", {} ]))
    assert_equal 2, state("goat").step
  end

  test "the cook's bowl: she asks; the learner brings the bowl from Bhaddā's wheel, across the ages" do
    assert_match "need a good bowl", quests.scene(persona("cook"))
    assert_no_match "holding out", quests.scene(persona("cook")), "no bowl to hold out yet"
    @player.keep("bowl")
    scene = quests.scene(persona("cook"))
    assert_match "holding out a clay bowl that looks very, very old", scene
    assert_match "very old: worn smooth", scene

    done = quests.apply(answer("cook", [ "ask_for", { item: "bowl" } ], language: "hi"))
    assert_equal [ [ "bowl", "bring", true, [ "bowl" ] ] ], done.map { it.to_h.values_at(:quest, :step, :done, :taken) }
    assert_empty @player.reload.bag
    assert_match "wonderfully old clay bowl", quests.scene(persona("cook"))
  end

  test "an outcome on the wire names its items" do
    wire = quests.act("take", item: "goat").as_wire
    assert_equal [ "goat", "find", nil ], wire.values_at(:quest, :step, :by)
    assert_equal({ key: "goat", name: "Kāḷī the goat", words: { "pi" => "ajā", "sa" => "ajā", "hi" => "bakarī", "fr" => "chèvre", "ja" => "山羊", "ja-Hira" => "やぎ" }, model: "animals/goat",
                   picture: "items/goat.png", follows: true, verb: "lead" },
                 wire[:given].sole)
  end

  def yes = ScriptedLlm.new(*Array.new(4) { verdict(true) })

  def bought(npc, quest, step, llm: yes) = quests(llm:).apply(answer(npc, [ "step_done", { quest:, step: } ], language: "fr"))

  test "a passport costs twenty coins: not a coin less, and not twice while you carry it" do
    @player.update!(coins: 19)
    assert_match "It costs twenty gold coins", quests.scene(persona("ga_garde"))
    assert_match "The learner has 19 gold coins", quests.scene(persona("ga_garde"))
    assert_empty bought("ga_garde", "ga_passeport", "buy")

    @player.update!(coins: 21)
    outcome = bought("ga_garde", "ga_passeport", "buy").sole
    assert_equal [ true, -20, [ "passeport" ] ], [ outcome.done, outcome.coins, outcome.given ]
    assert_equal 1, @player.reload.coins
    @player.update!(coins: 40)
    assert_match "may go in and out", quests.scene(persona("ga_garde"))
    assert_empty bought("ga_garde", "ga_passeport", "buy")
  end

  test "the fox gets a passport only from someone who clearly says yes; the guards sell another, without a fanfare" do
    assert_nil quests.scene(persona("ga_renard"))&.match(/passport for your collection|you'd love to have it/)
    @player.update!(coins: 45)
    bought("ga_garde", "ga_passeport", "buy")
    assert_match "you'd love to have it", quests.scene(persona("ga_renard"))
    assert_empty bought("ga_renard", "ga_renard", "charm", llm: ScriptedLlm.new(verdict(false)))
    assert @player.reload.carries?("passeport")

    assert_equal [ [ "passeport" ], false ], bought("ga_renard", "ga_renard", "charm").sole.then { [ it.taken, it.done ] }
    assert_not @player.reload.carries?("passeport")
    again = bought("ga_gardemanger", "ga_passeport", "buy").sole
    assert_equal [ [ "passeport" ], false ], [ again.given, again.done ]
  end

  test "a crêpe costs a coin and fills your hearts, as often as you like" do
    @player.update!(coins: 2)
    2.times do |i|
      @player.update_columns(hearts: 1, last_hit_at: Time.current)
      outcome = bought("ga_suzette", "ga_crepe", "eat").sole
      assert_equal [ true, i.zero? ], [ outcome.fed, outcome.done ]
      assert_equal Framework::Health::MAX, @player.reload.hearts
    end
    assert_empty bought("ga_suzette", "ga_crepe", "eat"), "no more coins"
  end
end
