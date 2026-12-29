module Pali
  # Answers a learner's line (Pali::NpcTurn) and accepts what the answer
  # proposes for the learner's quests (Pali::Quests), telling the learner
  # what changed (journal: Pali::Journal; quest {quest, step, done, given, taken, by}); then folds
  # older turns into the conversation's summary when enough have piled up
  # (Pali::Summary).
  class NpcReplyJob < ApplicationJob
    queue_as :default

    discard_on ActiveRecord::RecordNotFound

    def perform(utterance_id)
      said = Utterance.find(utterance_id)
      answer = NpcTurn.call(said)
      quests(answer, said.gift) if answer
      Summary.update(said.conversation)
    end

    private

    def quests(answer, gift)
      player = answer.conversation.player
      outcomes = Quests.new(player, llm: Llm.configured(timeout: TalkConfig.current.timeout, account: player.cloud_account("judge"))).apply(answer, gift:)
      crowned = Castle.crown(player) if outcomes.any?
      outcomes += [ crowned ] if crowned
      Journal.tell(player)
      return if outcomes.empty?

      journal = Journal.new(player, player.map)
      outcomes.each { ActionCable.server.broadcast(Conversation.stream(player), { type: "quest", **journal.told(it) }) }
    end
  end
end
