require "test_helper"

class Pali::SummaryTest < ActiveSupport::TestCase
  setup do
    @conversation = Pali::Conversation.with(Pali::Player.for(username("Rae")), Pali::Persona.fetch("potter"))
    @config = Pali::TalkConfig.current.with(history_turns: 2, summarise_every: 2)
  end

  def turns(n, language: "pi")
    n.times do |i|
      @conversation.utterances.create!(speaker: "learner", language:, text: "Namo #{i}")
      @conversation.utterances.create!(speaker: "npc", language:, text: "Āvuso #{i}.")
    end
  end

  test "nothing is summarised while the history still holds every turn, or too few have fallen out" do
    turns(3) # one turn out of the history of 2
    llm = ScriptedLlm.new
    Pali::Summary.update(@conversation, llm:, config: @config)
    assert_empty llm.calls
  end

  test "turns that fall out of the history are folded into the memory, with the memory so far" do
    @conversation.update!(summary: "The learner is called Rae.")
    turns(4)
    llm = ScriptedLlm.new("Rae greeted me twice.")
    Pali::Summary.update(@conversation, llm:, config: @config)

    call = llm.calls.sole
    assert_equal "deepseek/deepseek-v4.1-flash-1214", call.model
    assert_match "memory of Bhaddā", call.messages.first[:content]
    assert_equal "Memory so far: The learner is called Rae.\n\nMore of the conversation:\n" \
                 "Learner (Pali): Namo 0\nBhaddā (Pali): Āvuso 0.\nLearner (Pali): Namo 1\nBhaddā (Pali): Āvuso 1.", call.messages.last[:content]

    @conversation.reload
    assert_equal "Rae greeted me twice.", @conversation.summary
    assert_equal @conversation.utterances.fourth.id, @conversation.summarised_through_id
    assert_in_delta 0.002, @conversation.summary_cost.to_f

    Pali::Summary.update(@conversation, llm:, config: @config) # nothing new has fallen out
    assert_equal 1, llm.calls.size
  end

  test "a failed call leaves the memory as it was, to be tried after the next turn" do
    turns(4)
    Pali::Summary.update(@conversation, llm: ScriptedLlm.new(Pali::Llm::Error.new("503", retryable: true)), config: @config)
    assert_nil @conversation.reload.summarised_through_id
  end
end
