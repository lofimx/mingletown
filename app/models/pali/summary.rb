module Pali
  # An NPC's memory of a learner beyond the prompt's history: once enough
  # turns have fallen out of it (TalkConfig summarise_every), they're folded,
  # with the memory so far, into a new short English summary
  # (pl_conversations.summary) by the summary model.
  module Summary
    WORDS = 120

    module_function

    def update(conversation, llm: Llm.configured(timeout: TalkConfig.current.summary_timeout, account: conversation.player.cloud_account("summary")), config: TalkConfig.current)
      fold = due(conversation, config) or return
      return unless llm

      options = ModelParameters.filter(config.summary_model, config.summary_options)
      completion = llm.complete(model: config.summary_model, messages: messages(conversation, fold), **options)
      conversation.update!(summary: completion.content.strip, summarised_through_id: fold.last.id,
                           summary_cost: conversation.summary_cost + completion.cost.to_f)
    rescue Llm::Error => e
      Rails.logger.warn("Pali summary for conversation #{conversation.id}: #{e.message}") # tried again after the next turn
    end

    # The lines to fold now, oldest first, or nil: everything older than the
    # history the prompt keeps, once there are summarise_every turns of it.
    def due(conversation, config)
      lines = conversation.unsummarised.where.not(status: "tired").to_a
      older = lines[0...-(config.history_turns * 2)] || []
      older if older.count(&:learner?) >= config.summarise_every
    end

    def messages(conversation, lines)
      npc = conversation.npc
      name = npc.name(npc.languages.first)
      transcript = lines.map { "#{it.learner? ? "Learner" : name} (#{Language.fetch(it.language).name}): #{it.text}" }.join("\n")
      [
        { role: "system", content: <<~TEXT.strip },
          You keep the memory of #{name}, a character in a language-learning game (#{npc.role}), about the learner they talk with. You get what #{name} remembered so far and more of their conversation. Write the updated memory in English, in at most #{WORDS} words, as #{name}'s own notes in the third person: what the learner is called and what they've said about themselves, what the two of them talked about, and anything asked for, promised or given. Leave out how well the learner speaks. Plain text only.
        TEXT
        { role: "user", content: "Memory so far: #{conversation.summary.presence || "(nothing yet)"}\n\nMore of the conversation:\n#{transcript}" }
      ]
    end
  end
end
