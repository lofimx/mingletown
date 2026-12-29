require "test_helper"

class Pali::RecordingTest < ActiveSupport::TestCase
  include FakeOpenRouter::Helpers

  setup { @player = Pali::Player.for(username("Pat")) }

  def tone(seconds, level = 8000) = Pali::Speech::Wav.encode(([ level, -level ] * (seconds * 8000)).pack("s<*"))

  def keep(outcome: "heard", telemetry: {}, audio: tone(1), **) = Pali::Recording.keep(player: @player, audio:, source: "conversation", language: "fr", outcome:, telemetry:, **)

  def heard(text) = Pali::Hearing.create!(player: @player, language: "fr", engine: "stt:x", text:)

  test "keeps the whole clip, and the moment: where they were, the last lines, their quests" do
    persona = Pali::Persona.fetch("ga_luc")
    Pali::Conversation.with(@player, persona).utterances.create!(speaker: "npc", language: "fr", text: "Bonjour, mon ami !")
    Pali::QuestState.create!(player: @player, quest: "ga_luc", step: 0)
    kept = keep(persona: "ga_luc", hearing: heard("Luc."))
    assert_equal [ 1.0, "Luc." ], [ kept.seconds, kept.heard ]
    assert_equal tone(1), kept.audio.download
    assert_equal [ "Bonjour, mon ami !" ], kept.reload.context["lines"].map { it["text"] }
    assert_equal({ "ga_luc" => 0 }, kept.context["quests"])
  end

  test "not what isn't a recording of ours, nor from an unknown place" do
    assert_nil keep(audio: "not a wav")
    assert_nil keep(audio: lab_wav(0.5, rate: 48_000))
    assert_nil Pali::Recording.keep(player: @player, audio: tone(1), source: "elsewhere", language: "fr", outcome: "heard")
  end

  test "what the recogniser was sent can be made again: cut, and louder" do
    kept = keep(telemetry: { cut: [ 4000, 12_000 ], gain: 2 })
    assert_equal tone(0.5, 16_000), kept.sent
    assert_equal tone(1), kept.sent(whole: true)
    assert_equal tone(1), keep.sent
  end

  test "old ones go, unless somebody wrote down what was said" do
    old, written, recent = keep, keep, keep
    [ old, written ].each { it.update_columns(created_at: 91.days.ago) }
    written.update!(truth: "Bonjour, Luc !")
    Pali::Recording.sweep
    assert_equal [ written, recent ].sort_by(&:id), Pali::Recording.order(:id).to_a
    assert_not Pali::Recording.exists?(old.id)
  end

  test "said again at once after not being heard" do
    keep(outcome: "nothing")
    assert_includes keep.doubts, "again"
    assert_not_includes keep.doubts, "again" # that one was heard
  end

  test "a browser's telemetry is kept only as far as it makes sense" do
    clean = Pali::Recording::Telemetry.method(:clean)
    assert_equal({ "opened_ms" => 900, "warm" => false, "microphone" => { "sampleRate" => 48_000, "noiseSuppression" => true }, "stopped" => "finished", "levels" => [ 0.1, 0 ], "cut" => [ 0, 100 ], "gain" => 1.5 },
      clean.({ opened_ms: 900, warm: false, microphone: { sampleRate: 48_000, noiseSuppression: true, deviceId: "abc" }, stopped: "finished", levels: [ 0.1, "x" ], cut: [ 0, 100 ], gain: 1.5, more: 1 }.to_json))
    assert_empty clean.("not json")
    assert_empty clean.("[1]")
    assert_empty clean.({ cut: [ 5, 2 ], gain: 1000, stopped: "?", levels: 3 })
  end

  test "doubts" do
    doubts = ->(outcome: "heard", seconds: 3, **telemetry) { Pali::Recording::Doubts.of(telemetry: telemetry.deep_stringify_keys, outcome:, seconds:) }
    assert_empty doubts.(levels: [ 0.001, 0.001, 0.001, 0.1 ], opened_ms: 40)
    assert_equal %w[ early ], doubts.(levels: [ 0.1, 0.1, 0.1, 0.1 ])
    assert_equal %w[ slow ], doubts.(levels: [ 0, 0, 0, 0.1 ], opened_ms: 1200)
    assert_equal %w[ unmeasured ], doubts.(levels: [])
    assert_empty doubts.(levels: [], seconds: 0.4)
    assert_equal %w[ faint unheard ], doubts.(outcome: "nothing", levels: [ 0.001, 0.015 ])
    assert_equal %w[ failed ], doubts.(outcome: "not_heard")
    assert_empty doubts.(), "a recital sends no levels"
  end

  test "a back-test tries each way once on each clip, and scores it against what was said" do
    kept = keep(hearing: heard("Luc."), telemetry: { cut: [ 4000, 12_000 ], gain: 1 })
    kept.update!(truth: "Bonjour, Luc !")
    keep.update!(truth: "Oui.")
    sizes = []
    fake = FakeOpenRouter.new.on("audio/transcriptions/models", body: { data: [ { id: "m/x", name: "X" } ] })
                             .on("audio/transcriptions") { |request| sizes << request.json.dig("input_audio", "data").size; { text: "bonjour luc", usage: { seconds: 1, cost: 0 } }.to_json }
    with_open_router(fake) do
      backtest = Pali::Backtest.new(listening: Pali::Listening.new(client: Pali::OpenRouter.configured))
      2.times { backtest.run([ kept.reload ], engines: [ "stt:m/x" ]) }
    end
    assert_equal 2, sizes.size, "never asked twice"
    assert_operator sizes.first, :<, sizes.last
    report = Pali::Backtest.report([ kept.reload ])
    assert_equal [ 1.0, 1.0, 0.0 ], report.map(&:right)
    assert_equal "at the time|sent", report.last.key
    assert_in_delta 0.7, report.last.errors, 0.01 # "bonjour" of "bonjourluc"
  end

  test "errors don't mind the script or the marks" do
    pali = Pali::Language.fetch("pi")
    assert_equal 0, Pali::Backtest.errors("Buddhaṃ saraṇaṃ", "बुद्धं सरणं।", pali)
    assert_equal 1, Pali::Backtest.errors("oui", "", Pali::Language.fetch("fr"))
  end
end
