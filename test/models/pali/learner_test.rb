require "test_helper"

class Pali::LearnerTest < ActiveSupport::TestCase
  PALI = Pali::Language.fetch("pi")

  setup do
    @player = Pali::Player.for(username("Rae"))
    @conversation = Pali::Conversation.with(@player, Pali::Persona.fetch("potter"))
  end

  def knows(*lemmas, seen: 0, produced: 1, at: Time.current)
    rows = lemmas.map { { player_id: @player.id, language: "pi", lemma: it, seen:, produced:, glossed: 0, source: "potter", first_seen_at: at, last_seen_at: at } }
    Pali::Vocab.insert_all(rows)
  end

  def replies(count, english:)
    count.times do |i|
      @conversation.utterances.create!(speaker: "npc", language: "pi", text: "Namo.", events: i < english ? [ { "type" => "english" } ] : [])
    end
  end

  test "levels come from the words known" do
    assert_equal [ 1, 1, 2, 2, 3, 4, 5 ], [ 0, 24, 25, 99, 100, 300, 5000 ].map { Pali::Level.of(known: it) }
  end

  test "mostly English holds the level at 1" do
    assert_equal 1, Pali::Level.of(known: 400, english_share: 0.6)
    assert_equal 4, Pali::Level.of(known: 400, english_share: 0.5)
  end

  test "a newcomer gets the persona's newcomer level, and no words" do
    learner = Pali::Learner.for(@player, PALI, newcomer_level: 2)
    assert_equal [ 2, [], [] ], [ learner.level, learner.known, learner.recent ]
    assert_match "no words yet", learner.to_prompt
  end

  test "the learner's level, best-known words (used ones first) and newest words" do
    knows(*(1..30).map { "word#{it}" }, at: 1.day.ago)
    knows("ajā", seen: 10, produced: 4, at: 2.days.ago)
    knows("idha", "kahaṃ", seen: 1, produced: 0) # met just now, not known yet
    learner = Pali::Learner.for(@player, PALI)
    assert_equal 2, learner.level
    assert_equal "ajā", learner.known.first
    assert_not_includes learner.known, "idha"
    assert_equal %w[ idha kahaṃ ], learner.recent.first(2).sort
    assert_equal 8, learner.recent.size
  end

  test "the share of their lines in English holds them back" do
    knows(*(1..30).map { "word#{it}" })
    replies(10, english: 6)
    assert_in_delta 0.6, Pali::Learner.english_share(@player, PALI)
    assert_equal 1, Pali::Learner.for(@player, PALI).level
  end
end
