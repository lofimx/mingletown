require "test_helper"

class Pali::ReplyTest < ActiveSupport::TestCase
  PALI = Pali::Language.fetch("pi")
  SANSKRIT = Pali::Language.fetch("sa")
  HINDI = Pali::Language.fetch("hi")

  def word(text, lemma = text, gloss = "a word", grammar = nil) = { text:, lemma:, gloss:, grammar: }

  def reply_json(say: [ word("idha", "idha", "here") ], heard: [], gesture: nil, events: [])
    { say:, heard:, gesture:, events: }.to_json
  end

  test "a valid reply gives its words, gesture and events" do
    json = reply_json(say: [ word("ayaṃ", "ima", "this", "nom. sg. m."), word("ajo", "aja", "goat", "nom. sg. m."), { text: ".", lemma: nil, gloss: nil, grammar: nil } ],
                      gesture: "points at the goat", events: [ { type: "point_to", item: nil, quest: nil, step: nil, place: "field" } ])
    reply = Pali::Reply.parse(json, language: PALI)

    assert reply.valid?, reply.errors.inspect
    assert_equal "ayaṃ ajo.", reply.text
    assert_equal %w[ ima aja ], reply.lemmas
    assert_equal "points at the goat", reply.gesture
    assert_equal [ { "type" => "point_to", "place" => "field" } ], reply.events
  end

  test "text is joined with spaces, without a space before punctuation" do
    json = reply_json(say: [ word("kahaṃ"), { text: "?", lemma: nil, gloss: nil, grammar: nil }, word("ehi") ])
    assert_equal "kahaṃ? ehi", Pali::Reply.parse(json, language: PALI).text
  end

  test "opening quotes and brackets take a space before them and none after" do
    punct = ->(text) { { text:, lemma: nil, gloss: nil, grammar: nil } }
    json = reply_json(say: [ word("vadāma"), punct.("“"), word("ācariyo"), punct.("”"), word("ti"), punct.("("), word("idha"), punct.(")"), punct.(".") ])
    assert_equal "vadāma “ācariyo” ti (idha).", Pali::Reply.parse(json, language: PALI).text
  end

  test "code fences around the JSON are tolerated" do
    assert Pali::Reply.parse("```json\n#{reply_json}\n```", language: PALI).valid?
  end

  test "text is normalised to NFC, and ṁ to ṃ" do
    decomposed = "a\u0304"
    reply = Pali::Reply.parse(reply_json(say: [ word("ki#{decomposed}", "ki#{decomposed}"), word("kiṁ", "kiṁ") ]), language: PALI)
    assert_equal "kiā kiṃ", reply.text
    assert_equal %w[ kiā kiṃ ], reply.lemmas
  end

  test "not JSON, or not the expected shape, is invalid" do
    assert_equal [ "not JSON" ], Pali::Reply.parse("Namo!", language: PALI).errors
    assert_equal [ "not a JSON object" ], Pali::Reply.parse("[]", language: PALI).errors
    assert_includes Pali::Reply.parse({ say: [] }.to_json, language: PALI).errors, "says nothing"
  end

  test "every word needs a lemma and a gloss; punctuation doesn't" do
    json = reply_json(say: [ { text: "gāmo", lemma: nil, gloss: "village", grammar: nil }, { text: "!", lemma: nil, gloss: nil, grammar: nil } ])
    assert_equal [ "word 1 (gāmo) has no lemma" ], Pali::Reply.parse(json, language: PALI).errors
  end

  test "events come from the closed list, with what each needs" do
    events = [ { type: "dance", item: nil, quest: nil, step: nil, place: nil },
               { type: "give_item", item: nil, quest: nil, step: nil, place: nil },
               { type: "step_done", item: nil, quest: "goat", step: nil, place: nil } ]
    errors = Pali::Reply.parse(reply_json(events:), language: PALI).errors

    assert_equal [ "event 1 has an unknown type (dance)", "event 2 (give_item) needs item", "event 3 (step_done) needs step" ], errors
  end

  test "Pali is written only in Pali's IAST letters: no Devanagari, no English letters, no Sanskrit sibilants" do
    assert_equal [ "Pali words must be in IAST: इध" ], Pali::Reply.parse(reply_json(say: [ word("इध") ]), language: PALI).errors
    assert_equal [ "Pali words must be in IAST: where, śramaṇa" ],
                 Pali::Reply.parse(reply_json(say: [ word("where"), word("śramaṇa") ]), language: PALI).errors
  end

  test "Sanskrit allows its own letters" do
    assert Pali::Reply.parse(reply_json(say: [ word("śramaṇaḥ"), word("kṛṣṇa") ]), language: SANSKRIT).valid?
  end

  test "Hindi is written in Devanagari" do
    assert Pali::Reply.parse(reply_json(say: [ word("यह", "यह", "this"), word("कटोरा", "कटोरा", "bowl"), { text: "।", lemma: nil, gloss: nil, grammar: nil } ]), language: HINDI).valid?
    assert_equal [ "Hindi words must be in Devanagari: katora" ],
                 Pali::Reply.parse(reply_json(say: [ word("katora") ]), language: HINDI).errors
  end

  test "the player's words (heard) are not checked for script: learners write anything" do
    heard = [ { text: "where", lemma: "where", gloss: "where (English)", grammar: nil } ]
    reply = Pali::Reply.parse(reply_json(heard:), language: PALI)
    assert reply.valid?
    assert_equal [ "where" ], reply.heard.map { it["text"] }
  end

  test "the schema requires every field, as strict JSON schema modes need" do
    schema = Pali::Reply::SCHEMA
    assert_equal %w[ say heard gesture events ], schema[:required]
    assert_equal false, schema[:additionalProperties]
    assert_equal Pali::Reply::EVENTS.keys, schema.dig(:properties, :events, :items, :properties, :type, :enum)
  end

  FRENCH = Pali::Language.fetch("fr")
  JAPANESE = Pali::Language.fetch("ja")

  test "French, in its own letters and nothing else" do
    reply = Pali::Reply.parse(reply_json(say: [ word("L'"), word("été"), word("où"), { text: "!", lemma: nil, gloss: nil, grammar: nil } ]), language: FRENCH)
    assert reply.valid?, reply.errors.inspect
    assert_equal "L'été où!", reply.text
    assert_match "words must be in", Pali::Reply.parse(reply_json(say: [ word("gāmo") ]), language: FRENCH).errors.sole
    assert_not Pali::Reply.parse(reply_json(say: [ word("नमस्ते") ]), language: FRENCH).valid?
  end

  test "Japanese: unspaced, each word with its reading in kana" do
    say = [ word("学校").merge(reading: "がっこう"), word("は").merge(reading: nil), word("どこ").merge(reading: "どこ"), { text: "？", reading: nil, lemma: nil, gloss: nil, grammar: nil } ]
    reply = Pali::Reply.parse(reply_json(say:), language: JAPANESE)
    assert reply.valid?, reply.errors.inspect
    assert_equal "学校はどこ？", reply.text
    assert_equal %w[ がっこう は どこ ], reply.words.map { it["reading"] }, "a word in kana is its own reading"

    errors = ->(token) { Pali::Reply.parse(reply_json(say: [ token ]), language: JAPANESE).errors.join }
    assert_match "words must be in", errors.(word("gakkō").merge(reading: "がっこう"))
    assert_match "needs its reading in kana: 学校", errors.(word("学校").merge(reading: "gakkō"))
    assert_match "needs its reading in kana: 学校", errors.(word("学校"))
  end

  test "only Japanese words are asked for a reading" do
    fields = ->(language) { Pali::Reply.schema(language).dig(:properties, :say, :items, :required) }
    assert_includes fields.(JAPANESE), "reading"
    assert_not_includes fields.(FRENCH), "reading"
  end
end
