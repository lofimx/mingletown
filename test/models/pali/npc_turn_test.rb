require "test_helper"

class Pali::NpcTurnTest < ActiveSupport::TestCase
  PALI = Pali::Language.fetch("pi")

  setup do
    @player = Pali::Player.for(username("Rae"))
    @conversation = Pali::Conversation.with(@player, Pali::Persona.fetch("potter"))
    @sent = []
  end

  def say(text, language: PALI) = @conversation.utterances.create!(speaker: "learner", language: language.code, text:)

  def turn(said, llm) = Pali::NpcTurn.call(said, llm:, broadcast: ->(m) { @sent << m.deep_stringify_keys })

  def sent(type) = @sent.select { it["type"] == type }

  test "a reply streams in word by word, then is stored with what the learner said, glossed" do
    said = say("Namo, kahaṃ ajā?")
    llm = ScriptedLlm.new(ScriptedLlm.reply("Idha", "ajā", heard: %w[ Namo kahaṃ ajā ], gesture: "points at the yard"))
    answer = turn(said, llm)

    assert_equal [ "npc_started", "npc_token", "npc_token", "npc_token", "npc_reply" ], @sent.map { it["type"] }
    assert_equal %w[ Idha ajā . ], sent("npc_token").map { it.dig("token", "text") }
    assert(@sent.all? { it["npc"] == "potter" })

    assert_equal [ "npc", "pi", "Idha ajā.", "points at the yard", "ok" ], [ answer.speaker, answer.language, answer.text, answer.gesture, answer.status ]
    assert_equal [ "anthropic/claude-haiku-5.5", 0.002, 1000 ], [ answer.model, answer.cost.to_f, answer.prompt_tokens ]
    assert_equal %w[ Namo kahaṃ ajā ], said.reload.tokens.map { it["text"] }

    reply = sent("npc_reply").sole
    assert_equal answer.id, reply.dig("utterance", "id")
    assert_equal [ said.id, 3 ], [ reply.dig("heard", "id"), reply.dig("heard", "tokens").size ]
  end

  test "the prompt is the potter's, in the learner's language, with their history in that language and her memory" do
    @conversation.update!(summary: "The learner is called Rae.")
    first = say("Namo")
    turn(first, ScriptedLlm.new(ScriptedLlm.reply("Namo")))
    say("Namaḥ", language: Pali::Language.fetch("sa")).then { turn(it, ScriptedLlm.new(ScriptedLlm.reply("Namaḥ"))) }

    llm = ScriptedLlm.new(ScriptedLlm.reply("Āma"))
    turn(say("Ajā?"), llm)
    messages = llm.calls.sole.messages
    assert_match "Your name is Bhaddā.", messages.first[:content]
    assert_match "# What you remember of this learner\n\nThe learner is called Rae.", messages.first[:content]
    assert_equal [ "Namo", "Namo.", "Ajā?" ], messages.drop(1).map { it[:content] } # the Sanskrit turn isn't in the Pali history
    assert_match "use them again): namo.", messages.first[:content]
  end

  test "a reply that breaks the rules is taken back and asked for once more" do
    llm = ScriptedLlm.new(ScriptedLlm.reply("What"), ScriptedLlm.reply("Namo"))
    answer = turn(say("Namo"), llm)

    assert_equal [ "npc_started", "npc_token", "npc_token", "npc_cleared", "npc_reply" ], @sent.map { it["type"] }
    assert_equal [ :stream, :complete ], llm.calls.map(&:kind)
    assert_match "That reply broke the rules: Pali words must be in IAST", llm.calls.last.messages.last[:content]
    assert_equal [ "Namo.", "retried", 0.004 ], [ answer.text, answer.status, answer.cost.to_f ]
  end

  test "a failed call is tried once more; then the NPC is puzzled" do
    failure = Pali::Llm::Error.new("503: busy", retryable: true)
    answer = turn(say("Namo"), ScriptedLlm.new(failure, "not json"))

    assert_equal [ "npc_started", "npc_cleared", "npc_reply" ], @sent.map { it["type"] }
    assert_equal [ "Kiṃ? Puna vadehi.", "fallback", "looks puzzled" ], [ answer.text, answer.status, answer.gesture ]
  end

  test "a call that runs out of time isn't tried again: the NPC is puzzled at once" do
    llm = ScriptedLlm.new(Pali::OpenRouter::TimedOut.new(10))
    answer = turn(say("Namo"), llm)

    assert_equal 1, llm.calls.size
    assert_equal [ "npc_started", "npc_reply" ], @sent.map { it["type"] }
    assert_equal [ "Kiṃ? Puna vadehi.", "fallback" ], [ answer.text, answer.status ]
  end

  test "without OpenRouter the NPC is puzzled" do
    answer = turn(say("Namo"), nil)
    assert_equal "fallback", answer.status
  end

  test "past the day's messages the NPC is tired, and no call is made" do
    llm = ScriptedLlm.new(*Array.new(3) { ScriptedLlm.reply("Namo") })
    4.times { turn(say("Namo"), llm) } # the test limit is 3 a day

    assert_equal 3, llm.calls.size
    tired = @conversation.utterances.last
    assert_equal [ "tired", "Ajja alaṃ. Sve puna kathessāma.", nil ], [ tired.status, tired.text, tired.cost ]
    assert_equal "tired", sent("npc_reply").last["status"]
  end

  test "once the month's spending reaches the ceiling every NPC is tired" do
    other = Pali::Conversation.with(Pali::Player.for(username("Sam")), Pali::Persona.fetch("farmer"))
    other.utterances.create!(speaker: "npc", language: "pi", text: "Namo.", cost: 1.0)

    llm = ScriptedLlm.new
    assert_equal "tired", turn(say("Namo"), llm).status
    assert_empty llm.calls
  end

  test "a line already answered isn't answered again (the job ran twice)" do
    said = say("Namo")
    turn(said, ScriptedLlm.new(ScriptedLlm.reply("Namo")))
    assert_nil turn(said, ScriptedLlm.new)
  end

  test "the turn's words go into the learner model, and the next prompt has them, with the NPC's part in the learner's quests" do
    turn(say("Namo, ajā?"), ScriptedLlm.new(ScriptedLlm.reply("Idha", "ajā", heard: %w[ Namo ajā goat ])))
    words = @player.vocab.in_language(PALI).order(:lemma).pluck(:lemma, :seen, :produced, :source)
    assert_equal [ [ "ajā", 1, 1, "potter" ], [ "goat", 0, 1, "potter" ], [ "idha", 1, 0, "potter" ], [ "namo", 0, 1, "potter" ] ], words

    @player.keep("goat")
    Pali::QuestState.create!(player: @player, quest: "goat", step: 2)
    llm = ScriptedLlm.new(ScriptedLlm.reply("Āma"))
    turn(say("Ajā!"), llm)
    system = llm.calls.sole.messages.first[:content]
    assert_match "# Right now\n\nThe learner has come back leading Kāḷī", system
    assert_match "The learner is carrying: Kāḷī, Nandā's black goat, on a rope.", system
    assert_match "Words they know best: ajā, goat, namo.", system
  end

  test "a tired line teaches nothing" do
    Pali::TalkConfig.use(Pali::TalkConfig.current.with(daily_messages: 0)) do
      turn(say("Namo"), ScriptedLlm.new)
    end
    assert_empty @player.vocab
  end
end
