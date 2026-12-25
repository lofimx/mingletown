require "test_helper"

# The reply job: the NPC answers (Pali::NpcTurn, over a faked OpenRouter),
# and what the answer proposes for the learner's quests is checked and
# told to them alone.
class Pali::NpcReplyJobTest < ActiveJob::TestCase
  include ActionCable::TestHelper
  include FakeOpenRouter::Helpers

  setup do
    @player = Pali::Player.for(username("Rae"))
    @stream = Pali::Conversation.stream(@player)
  end

  def fake(*events)
    reply = ScriptedLlm.reply("Kāḷī", events: events.map { |type, fields| { type:, item: nil, quest: nil, step: nil, place: nil, **fields } })
    FakeOpenRouter.new.on("chat/completions", content_type: "text/event-stream") { FakeOpenRouter.sse(reply) }
                      .on("models", body: { data: [] })
  end

  def said(npc, text) = Pali::Conversation.with(@player, Pali::Persona.fetch(npc)).utterances.create!(speaker: "learner", language: "pi", text:)

  test "Nandā takes Kāḷī: the step is done, the goat leaves your bag, and you're told" do
    @player.keep("goat")
    Pali::QuestState.create!(player: @player, quest: "goat", step: 2)
    with_open_router(fake([ "step_done", { quest: "goat", step: "bring" } ])) do
      Pali::NpcReplyJob.perform_now(said("daughter", "Kāḷī!").id)
    end
    quest = broadcasts(@stream).map { JSON.parse(it) }.find { it["type"] == "quest" }
    assert_equal [ "goat", "bring", "daughter", [ "goat" ] ], [ *quest.values_at("quest", "step", "by"), quest["taken"].map { it["key"] } ]
    assert_empty @player.reload.bag
  end

  test "an event no step wants changes nothing, and tells nothing" do
    with_open_router(fake([ "give_item", { item: "bowl" } ])) do
      Pali::NpcReplyJob.perform_now(said("potter", "Namo").id)
    end
    assert_empty broadcasts(@stream).map { JSON.parse(it) }.select { it["type"] == "quest" }
    assert_empty @player.reload.bag
  end
end
