module Pali
  # The NPC's answer to one learner line (an Utterance), run by
  # Pali::NpcReplyJob. Past the day's limit (Pali::Usage) the NPC says its
  # tired line with no call; and too when OpenRouter says our money is spent.
  # Otherwise the reply streams in from the model, each word
  # sent to the player as soon as it's written; a reply that breaks the
  # rules (or a failed call) is taken back and asked for once more, then
  # replaced by the puzzled line. Everything said is stored, and the words
  # of the turn counted (Pali::Vocab). The prompt has the learner's level
  # and words (Pali::Learner) and the NPC's part in their quests (Pali::Quests).
  #
  # Messages sent to the player (on Conversation.stream):
  #   npc_started {npc}                 a reply is coming
  #   npc_token   {npc, token}          one more word of it
  #   npc_cleared {npc}                 forget the words so far: it's being asked for again
  #   npc_reply   {npc, status, utterance, heard: {id, tokens}}
  class NpcTurn
    RETRY = "That reply broke the rules: %s. Answer again, with JSON only, following the schema.".freeze

    def self.call(said, **) = new(said, **).call

    def initialize(said, llm: Llm.configured(timeout: TalkConfig.current.timeout, account: said.conversation.player.cloud_account("npc")), config: TalkConfig.current, broadcast: nil)
      @said = said
      @conversation = said.conversation
      @language = Language.fetch(said.language)
      @persona = @conversation.npc
      @llm = llm
      @config = config
      @broadcast = broadcast || ->(message) { ActionCable.server.broadcast(Conversation.stream(@conversation.player), message) }
    end

    def call
      return if answered?
      return finish(tired, "tired", []) if Usage.tired?(@conversation.player, config: @config)

      send_out(type: "npc_started")
      reply, status, calls = converse
      finish(reply, status, calls)
    end

    private

    # Already answered (the job ran before, or another reply came first).
    def answered? = @conversation.utterances.where("id > ?", @said.id).exists?

    def converse
      calls = []
      return [ puzzled, "fallback", calls ] unless @llm

      messages = prompt
      begin
        calls << streamed(messages)
        reply = Reply.parse(calls.last.content, language: @language)
        return [ reply, "ok", calls ] if reply.valid?

        messages += [ { role: "assistant", content: calls.last.content }, { role: "user", content: format(RETRY, reply.errors.join("; ")) } ]
      rescue Llm::Error => e
        Rails.logger.warn("Pali NPC #{@persona.id}: #{e.message}")
        return [ tired, "tired", calls ] if e.spent?
        return [ puzzled, "fallback", calls ] if e.timed_out? # the learner has waited long enough
      end
      send_out(type: "npc_cleared")
      calls << @llm.complete(model: model, messages:, schema: Reply.schema(@language), **options)
      reply = Reply.parse(calls.last.content, language: @language)
      reply.valid? ? [ reply, "retried", calls ] : [ puzzled, "fallback", calls ]
    rescue Llm::Error => e
      Rails.logger.warn("Pali NPC #{@persona.id} (retry): #{e.message}")
      e.spent? ? [ tired, "tired", calls ] : [ puzzled, "fallback", calls ]
    end

    def prompt
      player = @conversation.player
      learner = Learner.for(player, @language, newcomer_level: @persona.newcomer_level)
      Prompt.messages(language: @language, persona: @persona, learner:, history: @conversation.history(@language, before: @said),
                      player: @said.text, memory: @conversation.summary, scene: Quests.new(player).scene(@persona, gift: @said.gift))
    end

    def streamed(messages)
      words = ReplyStream.new
      @llm.stream(model:, messages:, schema: Reply.schema(@language), **options) do |piece|
        words.feed(piece).each { send_out(type: "npc_token", token: it) }
      end
    end

    def model = @config.model_for(@language)

    def options = @options ||= @config.call_options(:npc, model)

    def tired = FixedLine.reply(:tired, @language)

    def puzzled = FixedLine.reply(:puzzled, @language)

    def finish(reply, status, calls)
      answer = Utterance.transaction do
        @said.update!(tokens: reply.heard) if reply.heard.any?
        @conversation.utterances.create!(
          speaker: "npc", language: @language.code, text: reply.text, tokens: reply.say, gesture: reply.gesture, events: reply.events,
          status:, model: calls.last&.model, prompt_tokens: total(calls, :prompt_tokens), completion_tokens: total(calls, :completion_tokens),
          cost: total(calls, :cost), ms: total(calls, :ms)
        )
      end
      Vocab.count(@conversation.player, @language, said: reply.say, heard: reply.heard, source: @persona.id) unless status == "tired"
      send_out(type: "npc_reply", status:, utterance: answer.as_wire, heard: { id: @said.id, tokens: @said.tokens })
      answer
    end

    def total(calls, field) = calls.filter_map(&field).then { it.empty? ? nil : it.sum }

    def send_out(message) = @broadcast.(message.merge(npc: @persona.id))
  end
end
