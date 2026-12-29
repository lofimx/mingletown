require "test_helper"

# Where a player is with every quest (Pali::Journal), and whom they've brought along (Pali::Escort).
class Pali::JournalTest < ActiveSupport::TestCase
  setup do
    Pali::SeedMap.seed!
    @player = Pali::Player.for(username("Rae"))
  end

  def map(slug) = Pali::Space.find_by!(town: true).maps.find_by!(slug:)

  def journal(slug = "lapin-perdu") = Pali::Journal.new(@player.reload, map(slug)).as_wire

  def quest(id, slug = "lapin-perdu") = journal(slug)[:quests].find { it[:id] == id }

  def at(quest, step, done: false) = Pali::QuestState.find_or_initialize_by(player: @player, quest:).update!(step:, done_at: (Time.current if done))

  test "at first nothing is given away, and someone here has something for you" do
    assert_equal({ id: "ga_lapin", state: "unknown", region: "gallia", place: "Insomnia", reading: false }, quest("ga_lapin"))
    assert_equal [ "ga_lapin", %w[ ga_pompon ga_biscotte ], "Talk to Pompon or Biscotte." ], [ journal[:up][:quest], journal[:up][:people].pluck(:id), journal[:up][:hint] ]
    assert_equal "next", journal[:marks]["ga_pompon"]
    assert_nil journal[:marks]["ga_noisette"]
  end

  test "whoever wants something you haven't got: once they've said so, the quest has begun, and they wait" do
    assert_equal "next", journal("pont")[:marks]["ga_peage"]
    Pali::Conversation.with(@player, Pali::Persona.fetch("ga_peage"))
    toll = quest("ga_troll", "pont")
    assert_equal [ "current", [ "rubis" ] ], [ toll[:state], toll[:next][:things].pluck(:key) ]
    assert_equal "wait", journal("pont")[:marks]["ga_peage"]
    @player.keep("rubis")
    assert_equal "next", journal("pont")[:marks]["ga_peage"]
  end

  test "whoever sells you something is marked, until you have it; the fox never is" do
    assert_equal "offer", journal("portes")[:marks]["ga_garde"]
    @player.keep("passeport")
    assert_not_equal "offer", journal("portes")[:marks]["ga_garde"]
    bazaar = journal("bazar")[:marks]
    assert_equal "offer", bazaar["ga_suzette"]
    assert_not_equal "offer", bazaar["ga_renard"]
  end

  test "a beginner is shown whom they've never talked to; someone who knows the language isn't" do
    assert_equal "talk", journal("bazar")[:marks]["ga_renard"]
    Pali::Conversation.with(@player, Pali::Persona.fetch("ga_renard"))
    assert_nil journal("bazar")[:marks]["ga_renard"]
    @player.conversations.delete_all
    100.times { |i| @player.vocab.create!(language: "fr", lemma: "mot#{i}", produced: 1, first_seen_at: Time.current, last_seen_at: Time.current) }
    assert_nil journal("bazar")[:marks]["ga_renard"]
  end

  test "looking for Noisette: she's in the hint and its picture, but not marked: she's hiding" do
    at("ga_lapin", 1)
    up = journal[:up]
    assert_equal [ "ga_noisette" ], up[:people].pluck(:id)
    assert_equal "Look for Noisette behind the giant flowers.", up[:hint]
    assert_equal "Cherche Noisette derrière les fleurs.", up[:words].map { it["text"] }.join
    assert_nil journal[:marks]["ga_noisette"]
    assert_equal "wait", journal[:marks]["ga_pompon"]
    assert_equal [ 1, 3 ], quest("ga_lapin")[:progress]
    assert_equal "Le lapin perdu", quest("ga_lapin")[:title].map { it["text"] }.join
  end

  test "found, Noisette follows you to Pompon; then she stays beside him" do
    assert_empty journal[:escorts]
    at("ga_lapin", 2)
    assert_equal [ [ "following", "characters/npc/ga_noisette" ] ], journal[:escorts].map { it.values_at(:state, :model) }
    assert_equal "next", journal[:marks]["ga_pompon"]
    at("ga_lapin", 3, done: true)
    escort = journal[:escorts].sole
    assert_equal [ "settled", "lapin-perdu", 9, 7, "ga_noisette" ], [ *escort.values_at(:state, :map), *escort[:usable].values_at(:x, :z, :npc) ]
    assert_equal "ga_noisette", Pali::Escort.settled_at(@player, map("lapin-perdu"), 9, 7).id
    assert_nil Pali::Escort.settled_at(@player, map("route"), 9, 7)
    assert_equal [ "done", "The lost bunny", [ "cle-barriere" ] ], [ *quest("ga_lapin").values_at(:state, :name), quest("ga_lapin")[:trophies].pluck(:key) ]
  end

  test "things still missing are what's next, and those who have them are marked" do
    at("ga_pique_nique", 1)
    @player.keep("the")
    here = journal("lapin-perdu-place")
    following = here[:quests].find { it[:id] == "ga_pique_nique" }[:next]
    assert_equal %w[ baguette fromage ], following[:things].pluck(:key)
    assert_equal "Find: baguette, cheese.", following[:hint].sub("piece of ", "")
    assert_equal %w[ next next ], here[:marks].values_at("ga_levain", "ga_tomme")
    assert_equal "wait", here[:marks]["ga_mirabelle"]
    @player.keep("baguette")
    @player.keep("fromage")
    assert_equal "next", journal("lapin-perdu-place")[:marks]["ga_mirabelle"]
  end

  test "where two languages are spoken, hints are in English only; talking to who starts a quest begins it" do
    Pali::Conversation.with(@player, Pali::Persona.fetch("qc_server"))
    entry = quest("qc_tuque", "suttama")
    assert_equal [ "current", nil, nil ], [ entry[:state], entry[:title], entry[:next][:words] ]
    assert_equal [ "tuque" ], entry[:next][:things].pluck(:key)
  end

  test "a quest begun in another country is listed; one never heard of isn't" do
    at("goat", 1)
    assert_equal [ "current", "India" ], quest("goat").values_at(:state, :place)
    assert_nil quest("bowl")
  end

  test "whoever is next in any quest can be shown: a person or a thing" do
    Pali::Quest.all.reject(&:errand?).each do |q|
      q.steps.each_index do |i|
        @player.quest_states.delete_all
        at(q.id, i) if i.positive?
        next if i.zero?

        slug = Pali::Persona.fetch(q.starts.first).map
        found = quest(q.id, slug)[:next]
        assert found[:people].any? || found[:things].any? || found[:hint].present?, "#{q.id}/#{q.steps[i].id}"
      end
    end
  end

  test "someone brought home stands on free ground, in reach" do
    maps = Pali::SeedMap::MAPS.keys.index_with { Pali::SeedMap.draw(it) }
    walkable = Pali::QuestCheck.explore(maps, "village")
    Pali::Quest.all.filter_map(&:escort).each do |way|
      assert_includes walkable[way.map], [ way.x, way.z ], way.npc
      assert_operator [ [ 1, 0 ], [ -1, 0 ], [ 0, 1 ], [ 0, -1 ] ].count { |dx, dz| walkable[way.map].include?([ way.x + dx, way.z + dz ]) }, :>=, 1, way.npc
      assert Pali::QuestCheck.stands?(way.to, nil, maps.slice(way.map), walkable), way.to
    end
  end
end
