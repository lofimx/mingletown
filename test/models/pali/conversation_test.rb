require "test_helper"

class Pali::ConversationTest < ActiveSupport::TestCase
  PALI = Pali::Language.fetch("pi")

  setup do
    @player = Pali::Player.for(username("Rae"))
    @conversation = Pali::Conversation.with(@player, Pali::Persona.fetch("potter"))
  end

  def line(speaker, text, language: "pi", status: "ok", **) = @conversation.utterances.create!(speaker:, language:, text:, status:, **)

  test "one conversation per player and NPC" do
    assert_equal @conversation, Pali::Conversation.with(@player, Pali::Persona.fetch("potter"))
    assert_not_equal @conversation, Pali::Conversation.with(@player, Pali::Persona.fetch("farmer"))
  end

  test "the history is the turns in the language, oldest first, leaving out tired lines and the line being answered" do
    line("learner", "Namo")
    line("npc", "Namo.")
    line("learner", "Namaḥ", language: "sa")
    line("npc", "Namaḥ.", language: "sa")
    line("learner", "Ajā?")
    line("npc", "Sve.", status: "tired")
    asking = line("learner", "Kahaṃ?")

    assert_equal [ { player: "Namo", npc: "Namo." } ], @conversation.history(PALI, before: asking)
    assert_equal 1, @conversation.history(PALI, limit: 1).size
  end

  test "a line waiting for its reply holds up the next, for a while" do
    assert_not @conversation.pending?
    line("learner", "Namo")
    assert @conversation.pending?
    assert_not @conversation.pending?(within: 0.seconds)
    line("npc", "Namo.")
    assert_not @conversation.pending?
  end

  test "the day's messages count every conversation the player has" do
    line("learner", "Namo")
    Pali::Conversation.with(@player, Pali::Persona.fetch("farmer")).utterances.create!(speaker: "learner", language: "pi", text: "Namo")
    line("learner", "Old", created_at: 1.day.ago)
    assert_equal 2, Pali::Usage.messages_today(@player)
  end
end
