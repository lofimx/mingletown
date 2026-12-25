require "test_helper"
require Rails.root.join("script/pali/eval/lib/pali_eval")

class PaliEvalTest < ActiveSupport::TestCase
  SITUATIONS = {
    "ancient" => [ { "id" => "a01", "npc" => "potter", "level" => 1, "scene" => "In the yard.",
                     "player" => { "pi" => "sukhī hohi!", "sa" => "svasti!" }, "look_for" => "A greeting.", "events" => [ "point_to" ] } ],
    "modern" => [ { "id" => "m06", "npc" => "driver", "level" => 2, "scene" => "At the gate.", "player" => { "en" => "How far?" },
                    "history" => { "hi" => [ { "player" => "नमस्ते", "npc" => "नमस्ते!" } ] }, "error" => "None really." } ]
  }.freeze
  JUDGE_CASES = [ { "id" => "j-pi-1", "language" => "pi", "rubric" => "Asked.", "transcript" => [ { "speaker" => "learner", "text" => "kahaṃ?" } ], "done" => true } ].freeze
  KNOWN = { "pi" => { 1 => %w[ aja gāma idha ], 2 => %w[ magga udapāna ] }, "hi" => { 1 => %w[ यह ], 2 => %w[ दूर सड़क गाड़ी बारिश ] } }.freeze
  MODELS = %w[ a/one b/two ].freeze

  def situations = PaliEval::Situation.load(SITUATIONS)

  test "each situation runs in its era's two languages; English lines are used for both" do
    a01, m06 = situations
    assert_equal [ %w[ pi sa ], %w[ hi pi ] ], [ a01.languages.map(&:code), m06.languages.map(&:code) ]
    assert_equal "svasti!", a01.player(Pali::Language.fetch("sa"))
    assert_equal "How far?", m06.player(Pali::Language.fetch("pi"))
    assert m06.english?
    assert_not a01.english?
  end

  test "history is per language, as the prompt wants it" do
    m06 = situations.last
    assert_equal [ { player: "नमस्ते", npc: "नमस्ते!" } ], m06.history(Pali::Language.fetch("hi"))
    assert_equal [], m06.history(Pali::Language.fetch("pi"))
  end

  test "jobs: every situation, language and model, then every judge case and model" do
    jobs = PaliEval::Jobs.build(situations:, judge_cases: JUDGE_CASES, models: MODELS)
    assert_equal 2 * 2 * 2 + 1 * 2, jobs.size
    assert_equal "a01.pi.a/one", jobs.first.id
    assert_equal "j-pi-1.b/two", jobs.last.id
    assert_equal %i[ npc judge ], jobs.map(&:kind).uniq
  end

  test "a resumed run skips jobs already done" do
    jobs = PaliEval::Jobs.build(situations:, judge_cases: JUDGE_CASES, models: MODELS)
    pending = PaliEval::Jobs.pending(jobs, done: [ "a01.pi.a/one", "j-pi-1.b/two" ])
    assert_equal jobs.size - 2, pending.size
    assert_not_includes pending.map(&:id), "a01.pi.a/one"
  end

  test "a level's learner knows that level's words and every lower one's, the last few as recent" do
    learner = PaliEval::KnownWords.new(KNOWN).learner(Pali::Language.fetch("hi"), 2)
    assert_equal 2, learner.level
    assert_equal %w[ यह दूर सड़क गाड़ी बारिश ], learner.known
    assert_equal %w[ सड़क गाड़ी बारिश ], learner.recent
  end

  test "CSV quotes what needs quoting and starts with a byte-order mark for spreadsheets" do
    csv = PaliEval::Csv.dump([ [ "a", "b,c", "say \"hi\"", "two\nlines", nil ] ])
    assert csv.start_with?("\uFEFF")
    assert_equal "a,\"b,c\",\"say \"\"hi\"\"\",\"two\nlines\",\r\n", csv.delete_prefix("\uFEFF")
  end

  def npc_result(situation:, language:, model:, valid: true, attempts: 1, ms: 1000, cost: 0.01, lemmas: %w[ aja ], events: [], text: "ayaṃ ajo.")
    { "id" => "#{situation}.#{language}.#{model}", "kind" => "npc", "situation" => situation, "language" => language, "model" => model,
      "level" => 1, "valid" => valid,
      "attempts" => Array.new(attempts) { |i| { "ms" => ms, "cost" => cost, "valid" => valid && i == attempts - 1 } }, # only the last can be valid
      "reply" => { "text" => text, "gesture" => "smiles", "events" => events.map { { "type" => it } },
                   "words" => lemmas.map { { "text" => it, "lemma" => it, "gloss" => "g", "grammar" => "nom." } } } }
  end

  test "grading sheets are blind: models shuffled per situation, labelled A, B…, with a separate key" do
    results = MODELS.map { npc_result(situation: "a01", language: "pi", model: it) }
    sheet = PaliEval::Sheet.new(results:, situations:, language: Pali::Language.fetch("pi"), seed: 7)

    header, *rows = sheet.rows
    assert_includes header, "Grammar (1–5)"
    assert_equal %w[ A B ], rows.map { it[header.index("Reply")] }
    assert rows.none? { |row| row.any? { |cell| MODELS.include?(cell) } }, "no model names in the graders' sheet"
    assert_equal MODELS.sort, sheet.key.drop(1).map(&:last).sort
    assert_equal sheet.rows, PaliEval::Sheet.new(results:, situations:, language: Pali::Language.fetch("pi"), seed: 7).rows, "the same seed shuffles the same way"
  end

  test "the sheet shows the scene, the learner's line, the reply with its glosses, and deliberate mistakes" do
    results = [ npc_result(situation: "m06", language: "hi", model: "a/one", text: "दूर है।") ]
    header, row = PaliEval::Sheet.new(results:, situations:, language: Pali::Language.fetch("hi"), seed: 1).rows
    cell = ->(name) { row[header.index(name)] }

    assert_equal "At the gate.", cell.("Scene")
    assert_equal "How far?", cell.("Learner says")
    assert_equal "दूर है।", cell.("NPC says")
    assert_equal "aja = g (nom.)", cell.("Glosses")
    assert_equal "None really.", cell.("Deliberate mistake")
  end

  test "the summary scores validity, retries, latency, cost, new words and events per model and language" do
    known = PaliEval::KnownWords.new(KNOWN)
    results = [
      npc_result(situation: "a01", language: "pi", model: "a/one", ms: 1000, cost: 0.01, lemmas: %w[ aja magga ], events: [ "point_to" ]),
      npc_result(situation: "a01", language: "pi", model: "a/one", ms: 3000, cost: 0.03, attempts: 2, lemmas: %w[ gāma ]),
      npc_result(situation: "a01", language: "pi", model: "b/two", valid: false, attempts: 2)
    ]
    rows = PaliEval::Summary.new(results:, situations:, known:).rows
    one = rows.find { it[:model] == "a/one" && it[:language].code == "pi" }
    two = rows.find { it[:model] == "b/two" }

    assert_equal 2, one[:replies]
    assert_equal 0.5, one[:valid_first_try]
    assert_equal 1.0, one[:valid]
    assert_equal 0.0, two[:valid]
    assert_equal 2000, one[:mean_ms]
    assert_in_delta 0.07, one[:cost], 1e-9 # three attempts: 0.01 + 0.03 + 0.03
    assert_in_delta 1.0 / 3, one[:new_word_share], 1e-9 # "magga" is a level-2 word; the learner is level 1
    assert_equal 0.5, one[:event_recall] # a01 expects point_to: one of two replies proposed it
  end

  test "judge accuracy is the share of right verdicts" do
    results = [ { "kind" => "judge", "model" => "a/one", "language" => "pi", "correct" => true, "ms" => 400, "cost" => 0.001 },
                { "kind" => "judge", "model" => "a/one", "language" => "pi", "correct" => false, "ms" => 600, "cost" => 0.001 } ]
    row = PaliEval::Summary.new(results:, situations:, known: PaliEval::KnownWords.new(KNOWN)).judge_rows.first
    assert_equal [ "a/one", 0.5, 2 ], row.values_at(:model, :accuracy, :cases)
  end

  test "the summary renders as a Markdown table" do
    results = [ npc_result(situation: "a01", language: "pi", model: "a/one") ]
    markdown = PaliEval::Summary.new(results:, situations:, known: PaliEval::KnownWords.new(KNOWN)).to_markdown
    assert_includes markdown, "| a/one | Pali |"
  end

  test "the real eval files are complete: every situation builds a prompt in each of its languages" do
    dir = PaliEval::DIR
    real = PaliEval::Situation.load(YAML.load_file(File.join(dir, "situations.yml")))
    known = PaliEval::KnownWords.new(YAML.load_file(File.join(dir, "known_words.yml")))

    assert_equal [ 20, 20 ], [ real.count { it.era.key == "ancient" }, real.count { it.era.key == "modern" } ]
    assert_equal real.size, real.map(&:id).uniq.size
    real.each do |situation|
      assert situation.look_for.present?, situation.id
      assert_empty situation.events - Pali::Reply::EVENTS.keys, situation.id
      situation.languages.each do |language|
        messages = Pali::Prompt.messages(language:, persona: situation.persona, learner: known.learner(language, situation.level),
                                         history: situation.history(language), player: situation.player(language), scene: situation.scene)
        assert_equal situation.player(language), messages.last[:content]
      end
    end
  end

  test "the real judge cases are balanced and in known languages" do
    cases = YAML.load_file(File.join(PaliEval::DIR, "judge_cases.yml"))
    assert_equal cases.size, cases.map { it["id"] }.uniq.size
    cases.group_by { it["language"] }.each do |code, list|
      Pali::Language.fetch(code)
      assert_equal list.size / 2, list.count { it["done"] }, "#{code}: as many yes as no"
    end
  end

  test "the configured models are OpenRouter ids" do
    config = YAML.load_file(File.join(PaliEval::DIR, "config.yml"))
    assert config["models"].all? { it.match?(%r{\A[\w.-]+/[\w.:-]+\z}) }
  end

  test "only options a model supports are sent (OpenRouter refuses the rest when parameters are required)" do
    options = { "temperature" => 0.7, "max_tokens" => 4000, "reasoning" => { "effort" => "low" } }
    assert_equal({ max_tokens: 4000, reasoning: { "effort" => "low" } }, PaliEval.supported(options, %w[ max_tokens reasoning tools ]))
    assert_equal({ temperature: 0.7, max_tokens: 4000, reasoning: { "effort" => "low" } }, PaliEval.supported(options, %w[ temperature max_tokens reasoning ]))
  end
end
