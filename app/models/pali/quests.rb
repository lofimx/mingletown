module Pali
  # Runs the quests (Pali::Quest) for one player. The LLM never decides
  # quest state alone: an NPC's reply may propose events (Pali::Reply's
  # closed list), and one is accepted only when a step that could be done
  # next allows it, from that NPC, and the facts check out: the item it
  # takes is in the learner's bag, and a step the server can't check is put
  # to the judge model with its rubric (Pali::Judge). Reach was checked
  # when the learner spoke. Actions in the world (taking a thing: Pali::Taking) finish
  # their steps the same way. Each finished step gives or takes its item.
  #
  # It also writes the NPC's "Right now" (Pali::Prompt's scene): their part
  # in the learner's quests, and what the learner carries.
  class Quests
    # A finished step, for the learner's notes: items by key; by is the
    # persona who finished it (nil for an action).
    # coins are what it paid (less than none: what it cost); fed: hearts full again; trophies what to show for a finished quest (Quest#trophies);
    # progress how many of its steps are done now, of how many.
    Outcome = Data.define(:quest, :step, :done, :given, :taken, :by, :coins, :fed, :trophies, :progress) do
      def initialize(coins: 0, fed: false, trophies: [], progress: nil, **) = super

      def as_wire
        items = ->(keys) { keys.map { Catalogue.item(it).as_wire } }
        { quest:, step:, done:, given: items.(given), taken: items.(taken), by:, coins:, fed:, progress:, **(done ? { name: Quest.fetch(quest).name, trophies: items.(trophies) } : {}) }
      end
    end

    JUDGE_LINES = 8 # of the conversation, for the judge

    def initialize(player, llm: nil, config: TalkConfig.current)
      @player = player
      @llm = llm
      @config = config
      @states = QuestState.where(player:).index_by(&:quest) # fresh, not the player's cached association
    end

    # +persona+'s part in the learner's quests and what the learner
    # carries, in English, for their prompt; nil if there's nothing.
    # +gift+: what the learner is holding out to them (Pali::Gift).
    def scene(persona, gift: nil)
      lines = Quest.all.select { it.era == persona.era && it.region == persona.region }.flat_map { part(it, persona) }
      carried = @player.bag(persona.era).map { Catalogue.item(it).carried_in(persona.era) }
      lines << "The learner is carrying: #{carried.join('; ')}." if carried.any?
      lines << "The learner has #{@player.coins} gold coins (pièces d'or)." if persona.era.dream?
      lines << gift.scene(wanted: wants?(persona, gift.item.key)) if gift
      lines.join("\n\n").presence
    end

    # Accepts, in order, what +answer+ (an NPC's utterance) proposes; the
    # steps it finished. What the learner held out (+gift+) is taken by whoever
    # wants it, whatever they answered. If neither, an easy step the learner tried is done.
    def apply(answer, gift: nil)
      persona = answer.conversation.npc
      outcomes = answer.events.filter_map { |event| accept(event, persona, answer) }
      outcomes += handed_over(gift.item.key, persona) if gift
      outcomes.presence || [ tried(persona, answer) ].compact
    end

    # An action in the world (+action+ "take", of +item+; or "read",
    # "befriend"…): the step it finishes, or nil if no quest wants it now.
    def act(action, item: nil)
      Quest.all.each do |quest|
        next if done?(quest)

        step = quest.open_steps(at(quest)).find { it.action == action && (item.nil? || it.gives == item) && @player.carries_all?(it.takes) } or next
        return finish(quest, step, by: nil)
      end
      nil
    end

    # A card of a reading quest, read and understood (Pali::Reading): the step it finishes, if it's the next one.
    def card(quest, step)
      finish(quest, step, by: step.npcs.first) if !done?(quest) && quest.open_steps(at(quest)).include?(step) && step.card
    end

    def done?(quest) = !quest.errand? && @states[quest.id]&.done? || false

    # Whether +action+ is what one of the player's quests waits for now.
    def awaits?(action) = Quest.all.any? { |quest| !done?(quest) && quest.open_steps(at(quest)).any? { it.action == action } }

    private

    # An easy step of +persona+'s that any real answer finishes: +answer+
    # followed something the learner said in the language, not in English.
    def tried(persona, answer)
      return unless answer.status.in?(%w[ ok retried ]) && answer.events.none? { it["type"] == "english" }

      Quest.all.each do |quest|
        next if done?(quest) || quest.era != persona.era || quest.region != persona.region

        step = quest.open_steps(at(quest)).find { it.easy && told?(it, persona) } or next
        return finish(quest, step, by: persona.id)
      end
      nil
    end

    # +item+ held out to +persona+: the steps up to the one that takes it, if
    # all that's left to do for it is easy, and all it takes is here.
    def handed_over(item, persona)
      wanting(item, persona).each do |quest, steps|
        return steps.map { finish(quest, it, by: persona.id) } if steps.all? { it.easy && told?(it, persona) }
      end
      []
    end

    def wants?(persona, item) = wanting(item, persona).any? { |_, steps| told?(steps.last, persona) }

    # The quests in which +persona+ takes +item+, now or soon, each with its steps from where it is to that one.
    def wanting(item, persona)
      Quest.all.filter_map do |quest|
        next if quest.errand? || done?(quest) || quest.era != persona.era || quest.region != persona.region

        steps = quest.steps.drop(at(quest))
        last = steps.index { it.takes.include?(item) && it.npcs.include?(persona.id) } or next
        [ quest, steps.first(last + 1) ]
      end
    end

    def at(quest) = quest.errand? ? 0 : @states[quest.id]&.step || 0

    def part(quest, persona)
      return (quest.people.include?(persona.id) && quest.done_tell ? [ quest.done_tell ] : []) if done?(quest) || served?(quest)

      open = quest.open_steps(at(quest))
      mine = open.select { told?(it, persona) }
      if mine.any?
        following = quest.steps[quest.index(mine.last) + 1]
        then_too = following && told?(following, persona)
        return [ *mine.map(&:tell), ("Then: #{following.tell}" if then_too) ].compact
      end
      quest.starts.include?(persona.id) ? [ open.find(&:meanwhile)&.meanwhile ].compact : []
    end

    # Whether +persona+ is told to do +step+: it's theirs, and what it takes is here.
    def told?(step, persona) = step.npcs.include?(persona.id) && step.tell.present? && @player.carries_all?(step.takes) && @player.coins >= step.cost

    # Whether an errand's thing is still in the learner's bag: no need of another.
    def served?(quest) = quest.errand? && quest.steps.any? { it.gives && @player.carries?(it.gives) }

    def accept(event, persona, answer)
      Quest.all.each do |quest|
        next if done?(quest) || served?(quest) || quest.era != persona.era || quest.region != persona.region

        step = quest.open_steps(at(quest)).find { it.finished_by?(event, persona.id, quest.id) } or next
        return nil unless facts?(step, answer)

        return finish(quest, step, by: persona.id)
      end
      Rails.logger.info("Pali quests: #{persona.id}'s #{event.to_json} wasn't accepted (no step wants it now)")
      nil
    end

    def facts?(step, answer)
      return false unless @player.carries_all?(step.takes) && @player.coins >= step.cost

      step.judge.nil? || step.easy || judged?(step, answer)
    end

    def judged?(step, answer)
      return false unless @llm

      lines = answer.conversation.utterances.where(language: answer.language).where(id: ..answer.id).last(JUDGE_LINES)
      messages = Judge.messages(language: Language.fetch(answer.language), rubric: step.judge, transcript: lines.map { { speaker: it.speaker, text: it.text } })
      call = @llm.complete(model: @config.judge_model, messages:, schema: Judge::SCHEMA, schema_name: "verdict",
                           **@config.call_options(:judge, @config.judge_model))
      answer.update_columns(cost: answer.cost.to_d + call.cost.to_d) if call.cost
      verdict = Judge.parse(call.content)
      Rails.logger.info("Pali quests: the judge on #{step.id}: #{verdict ? "#{verdict.done} (#{verdict.reason})" : "no verdict"}")
      verdict&.done == true
    rescue Llm::Error => e
      Rails.logger.warn("Pali quests: the judge failed on #{step.id}: #{e.message}")
      false
    end

    def finish(quest, step, by:)
      QuestState.transaction do
        next unless @player.pay(step.cost)

        state = @states[quest.id] ||= QuestState.create_or_find_by!(player: @player, quest: quest.id)
        again = state.done?
        taken = step.takes.select { @player.hand_over(it) }
        given = step.gifts.select { @player.keep(it) }
        Player.update_counters(@player.id, coins: step.coins) if step.coins.positive?
        @player.rest! if step.feeds
        next_step = quest.index(step) + 1
        state.update!(step: next_step, done_at: state.done_at || (Time.current if next_step == quest.size))
        done = state.done? && !again && quest.name.present?
        Outcome.new(quest: quest.id, step: step.id, done:, given:, taken:, by:, coins: step.coins - step.cost, fed: step.feeds, trophies: done ? quest.trophies : [],
                    progress: ([ next_step, quest.size ] unless quest.errand?))
      end
    end
  end
end
