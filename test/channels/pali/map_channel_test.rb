require "test_helper"

class Pali::MapChannelTest < ActionCable::Channel::TestCase
  tests Pali::MapChannel

  setup do
    @map = pali_map("jetavana")
    @name = username("Rae")
    Presence.claim(@name, token: "t1")
    Pali::Player.for(@name).update!(character: "leaf")
    stub_connection username: @name, presence_token: "t1"
  end

  test "subscribing streams the map, sends the roster and locates you in Pali" do
    assert_broadcasts(@map.stream, 1) { subscribe map_id: @map.id }
    assert subscription.confirmed?
    roster = transmissions.find { it["type"] == "roster" }
    assert_equal [ [ "Rae", "leaf" ] ], roster["players"].map { [ it["username"], it["character"] ] }
    assert_equal [ @name.key ], Presence.online_keys(world: "pali", location: @map.location)
  end

  test "moves are kept and broadcast" do
    subscribe map_id: @map.id
    assert_broadcasts(@map.stream, 1) { perform :move, x: 3.0, z: 4.0, facing: 1.0 }
    assert_equal [ 3.0, 4.0 ], Pali::Player.for(@name).reload.then { [ it.x, it.z ] }
  end

  test "reading a sign" do
    village = pali_map("village")
    subscribe map_id: village.id
    perform :use, x: 12, z: 7, at: { "x" => 12.0, "z" => 8.0, "facing" => Math::PI } # JSON keys, as the client sends them
    sign = transmissions.find { it["type"] == "sign" }
    assert sign, transmissions.inspect
    assert_match(/Speak Pali!/, sign["text"])
  end

  test "a card: read, then its picture chosen; only within reach" do
    warren = pali_map("lapin-perdu")
    biscotte = warren.map_data["objects"].find { it["npc"] == "ga_biscotte" }
    x, z = biscotte.values_at("x", "z")
    near = { "x" => x.to_f, "z" => z + 1.0, "facing" => Math::PI }
    Pali::Player.for(@name).update!(map: warren)
    subscribe map_id: warren.id

    perform :read_card, x:, z:, text: "le lion", at: near
    perform :read_card, x:, z:, text: "Le chat !", typed: true, at: near
    assert_equal [ false, true ], transmissions.select { it["type"] == "card_read" }.map { it["read"] }
    perform :choose_card, x:, z:, picture: "souris", at: near
    assert_equal "souris", transmissions.last["picture"]
    perform :choose_card, x:, z:, picture: "chat", at: near
    assert_equal [ "journal", "quest" ], transmissions.last(2).map { it["type"] }
    assert_equal "un canard", transmissions[-2]["cards"]["ga_biscotte"]["text"]
    assert_equal [ 1, 4 ], transmissions.last["progress"]
    assert_equal [ "ga_biscotte" ], transmissions.last["next"]["people"].map { it["id"] }, "with what's next, whichever arrives first"

    perform :read_card, x:, z:, text: "un canard", at: { "x" => 1.0, "z" => 14.0, "facing" => 0.0 }
    assert_equal "out_of_reach", transmissions.last["type"]
  end

  test "you need a character" do
    Pali::Player.for(@name).update!(character: nil)
    subscribe map_id: @map.id
    assert subscription.rejected?
  end
end

class Pali::MapChannelTalkTest < ActionCable::Channel::TestCase
  include ActiveJob::TestHelper
  include FakeOpenRouter::Helpers

  tests Pali::MapChannel

  POTTER = { "x" => 14, "z" => 11 }.freeze
  NEAR = { "x" => 14.0, "z" => 10.0, "facing" => 0.0 }.freeze

  setup do
    @village = pali_map("village")
    @name = username("Rae")
    Presence.claim(@name, token: "t1")
    @player = Pali::Player.for(@name)
    @player.update!(character: "leaf")
    stub_connection username: @name, presence_token: "t1"
    subscribe map_id: @village.id
  end

  def conversation = Pali::Conversation.find_by(player: @player, persona: "potter")

  def sent(type) = transmissions.select { it["type"] == type }

  test "your NPC lines come on a stream of your own" do
    assert_has_stream Pali::Conversation.stream(@player)
    other = Pali::Player.for(username("Sam"))
    assert_not_equal Pali::Conversation.stream(@player), Pali::Conversation.stream(other)
  end

  test "talking to someone in reach opens your conversation with them" do
    perform :talk, **POTTER, at: NEAR
    opened = sent("conversation").sole
    assert_equal [ "potter", [], false ], opened.values_at("npc", "lines", "pending")
  end

  test "someone out of reach can't be talked to" do
    perform :talk, **POTTER, at: { "x" => 12.0, "z" => 8.0, "facing" => 0.0 }
    assert_empty sent("conversation")
    assert_equal [ { "type" => "out_of_reach", "x" => 14, "z" => 11 } ], sent("out_of_reach").map { it.except("message") }
  end

  test "a sign isn't someone" do
    perform :talk, x: 12, z: 7, at: { "x" => 12.0, "z" => 8.0, "facing" => 0.0 }
    assert_empty sent("conversation")
  end

  test "saying something stores it, tells you, and asks for the reply" do
    assert_enqueued_with(job: Pali::NpcReplyJob) do
      perform :say, **POTTER, language: "sa", text: "  Namaḥ,\n bhadre! ", at: NEAR
    end
    said = sent("said").sole
    assert_equal [ "potter", "Namaḥ, bhadre!", "sa", "learner" ], [ said["npc"], *said["utterance"].values_at("text", "language", "speaker") ]
    assert_equal [ "Namaḥ, bhadre!" ], conversation.utterances.map(&:text)
  end

  test "ṁ is written ṃ" do
    perform :say, **POTTER, language: "pi", text: "kiṁ", at: NEAR
    assert_equal "kiṃ", conversation.utterances.sole.text
  end

  test "one line at a time: the next waits for the reply" do
    perform :say, **POTTER, language: "pi", text: "Namo", at: NEAR
    assert_no_enqueued_jobs(only: Pali::NpcReplyJob) { perform :say, **POTTER, language: "pi", text: "Namo!", at: NEAR }
    assert_equal [ { "type" => "npc_busy", "npc" => "potter" } ], sent("npc_busy")

    perform :talk, **POTTER, at: NEAR
    assert sent("conversation").last["pending"]
  end

  test "only the era's languages, and not too much at once" do
    perform :say, **POTTER, language: "hi", text: "नमस्ते", at: NEAR
    perform :say, **POTTER, language: "pi", text: "a" * 301, at: NEAR
    perform :say, **POTTER, language: "pi", text: " \n ", at: NEAR
    assert_equal %w[ language length length ], sent("not_said").map { it["reason"] }
    assert_nil conversation&.utterances&.first
  end

  test "the reply comes to you alone" do
    fake = FakeOpenRouter.new.on("chat/completions", body: FakeOpenRouter.sse(ScriptedLlm.reply("Namo")), content_type: "text/event-stream")
                         .on("models", body: { data: [] })
    with_open_router(fake) do
      assert_broadcasts(Pali::Conversation.stream(@player), 5) do # started, two words, the reply, and where they are with their quests
        perform_enqueued_jobs { perform :say, **POTTER, language: "pi", text: "Namo", at: NEAR }
      end
    end
    assert_equal [ "Namo", "Namo." ], conversation.utterances.map(&:text)
  end
end

class Pali::MapChannelLearningTest < ActionCable::Channel::TestCase
  tests Pali::MapChannel

  GOAT = Pali::SeedMap::GOAT
  BY_THE_GOAT = { "x" => 18.0, "z" => 6.0, "facing" => Math::PI }.freeze

  setup do
    @name = username("Rae")
    Presence.claim(@name, token: "t1")
    @player = Pali::Player.for(@name)
    @player.update!(character: "leaf")
    stub_connection username: @name, presence_token: "t1"
  end

  def join(slug) = subscribe(map_id: pali_map(slug).id)

  test "Noisette, brought back, is talked to beside Pompon, and no longer where she hid" do
    Pali::QuestState.create!(player: @player, quest: "ga_lapin", step: 3, done_at: Time.current)
    @player.update!(map: pali_map("lapin-perdu"))
    join "lapin-perdu"
    perform :talk, x: 9, z: 7, at: { "x" => 9.0, "z" => 8.0, "facing" => Math::PI }
    assert_equal [ "ga_noisette" ], sent("conversation").map { it["npc"] }
    perform :talk, x: 18, z: 2, at: { "x" => 18.0, "z" => 3.0, "facing" => Math::PI }
    assert_equal 1, sent("conversation").size
  end

  def sent(type) = transmissions.select { it["type"] == type }

  test "leading Kāḷī from beside her: she follows you, once" do
    join("village")
    perform :use, x: GOAT[0], z: GOAT[1], at: BY_THE_GOAT
    quest = sent("quest").sole
    assert_equal [ "goat", "find", false, nil ], quest.values_at("quest", "step", "done", "by")
    assert_equal [ "goat" ], quest["given"].map { it["key"] }
    assert_equal [ "goat" ], @player.reload.bag

    perform :use, x: GOAT[0], z: GOAT[1], at: BY_THE_GOAT
    assert_equal({ "type" => "not_taken", "item" => "goat", "reason" => "carried" }, sent("not_taken").sole)
  end

  test "Kāḷī can't be led from afar, nor once she's home" do
    join("village")
    perform :use, x: GOAT[0], z: GOAT[1], at: { "x" => 12.0, "z" => 8.0, "facing" => 0.0 }
    assert_equal [ "out_of_reach" ], transmissions.map { it["type"] }.uniq - [ "roster", "containers" ]

    Pali::QuestState.create!(player: @player, quest: "goat", step: 4, done_at: Time.current)
    perform :use, x: GOAT[0], z: GOAT[1], at: BY_THE_GOAT
    assert_equal "not_now", sent("not_taken").sole["reason"], "a quest item, and no quest wants her now"
  end

  test "meditating in a cell can open your eyes in the other era: only from within reach" do
    join("jetavana")
    _n, x, z = Pali::SeedMap.cells.first
    perform :travel, x:, z:, to: "sineru", at: { "x" => x.to_f, "z" => z.to_f, "facing" => 0.0 }
    assert_equal({ "type" => "travel", "to" => "sineru" }, sent("travel").sole)
    assert_equal [ x.to_f, z.to_f ], [ @player.reload.x, @player.z ], "where you sit is kept, for the next page"

    perform :travel, x:, z:, to: "sineru", at: { "x" => 2.0, "z" => 8.0, "facing" => 0.0 }
    assert_equal 1, sent("travel").size
    perform :travel, x: 2, z: 7, to: "sineru", at: { "x" => 2.0, "z" => 8.0, "facing" => 0.0 } # a sign: not a place to meditate
    assert_equal 1, sent("travel").size
  end

  test "Words I know: each of the era's languages, with your level, newest first" do
    pi = Pali::Language.fetch("pi")
    Pali::Vocab.count(@player, pi, said: [ { "text" => "ajā", "lemma" => "ajā", "reading" => nil, "gloss" => "goat" } ], heard: [], source: "potter",
                                   now: 1.hour.ago)
    Pali::Vocab.count(@player, pi, said: [], heard: [ { "text" => "namo", "lemma" => "namo", "reading" => nil, "gloss" => "greetings" } ], source: "daughter")
    join("village")
    perform :glossed, language: "pi", lemma: "ajā"
    perform :glossed, language: "hi", lemma: "ajā" # not this era's
    assert_equal 1, @player.vocab.find_by(lemma: "ajā").glossed

    perform :words
    languages = sent("words").sole["languages"]
    assert_equal [ "pi", "sa" ], languages.map { it["code"] }
    assert_equal [ 1, 1 ], languages.map { it["level"] }
    assert_equal [ { "lemma" => "namo", "reading" => nil, "gloss" => "greetings", "from" => "Nandā", "known" => true },
                   { "lemma" => "ajā", "reading" => nil, "gloss" => "goat", "from" => "Bhaddā", "known" => false } ], languages.first["words"]
    assert_empty languages.last["words"]
  end
end
