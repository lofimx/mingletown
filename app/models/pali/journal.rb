module Pali
  # Where a player is with every quest, for the Character Screen, the hint on
  # the HUD and the marks over people's heads:
  #   quests  each one done, current (with what's next) or unknown (nothing
  #           said of it but that it's there); those of the place they're in,
  #           and any they've begun elsewhere
  #   marks   { persona => kind }, the most pressing of (MARKS):
  #             next   who to see next, or who starts something new here
  #             heart  the same, for the one who loves everybody (a persona's own mark)
  #             read   the same, for a reading quest
  #             offer  who always has something for you, for a coin or a few
  #             wait   whose quest you're in, waiting for something
  #             talk   whom you've never talked to (for beginners only: whoever
  #                    knows the language better needs no invitation)
  #   up      what to do now: the quest last moved on, else someone on this map
  #           who starts one
  #   cards   { persona => card } to read (Pali::Reading)
  #   escorts who's following, or has been brought home (Pali::Escort)
  # Titles and hints are in the place's language where only one is spoken
  # (Insomnia's French, with each word to look up, as its signs are), and in
  # English for screen readers and everywhere else.
  class Journal
    MARKS = %w[ next heart read offer wait talk ].freeze
    BEGINNER = 2 # the highest level (Pali::Level) at which everyone new is marked

    def initialize(player, map)
      @player = player
      @map = map
      @states = QuestState.where(player:).index_by(&:quest)
      @bag = player.bag
      @talked = Conversation.where(player:).pluck(:persona).to_set
    end

    # Tells +player+ (each of their tabs) where they are with everything now.
    def self.tell(player)
      ActionCable.server.broadcast(Conversation.stream(player), { type: "journal", **new(player, player.map).as_wire }) if player.map
    end

    def as_wire
      { quests: shown.map { entry(it) }, marks:, up:, cards: Reading.wire(@player, @map.era, @map.region), escorts: Escort.of(@player).map(&:as_wire) }
    end

    # What happened in a quest, for the page, with what's next in it: the two
    # go together, as messages sent one after another may arrive the other
    # way round (Action Cable hands them to several threads).
    def told(outcome)
      quest = Quest.fetch(outcome.quest)
      { **outcome.as_wire, next: (following(quest) if @map && state(quest) == "current") }
    end

    # Who to mark on this map's people, and how.
    def marks
      here = Quest.all.select { local?(it) }
      new = here.reject { it.errand? || state(it) != "unknown" }.flat_map { |q| q.starts.map { [ it, q.reading? ? "read" : "next" ] } }
      current = here.select { state(it) == "current" }
      going = current.flat_map { |q| (step(q).hidden ? [] : seek(step(q))).map { [ it, q.reading? ? "read" : "next" ] } }
      waiting = current.flat_map { |q| q.starts + (step(q).hidden ? [] : step(q).npcs) }.map { [ it, "wait" ] }
      offers = here.select { it.errand? && it.name && !served?(it) }.flat_map(&:starts).map { [ it, "offer" ] }
      (new + going + waiting + offers + strangers).sort_by { |_, kind| -MARKS.index(kind) }.to_h.to_h { |id, kind| [ id, kind == "next" ? Persona.fetch(id).mark || kind : kind ] } # the last of each wins
    end

    def up
      moving = Quest.all.select { local?(it) && !it.reading? && state(it) == "current" }.max_by { @states[it.id]&.updated_at || Time.at(0) }
      return { quest: moving.id, **following(moving) } if moving

      fresh = Quest.all.find { local?(it) && !it.errand? && !it.reading? && state(it) == "unknown" && (it.starts & people).any? }
      { quest: fresh.id, **talk_to(fresh.starts & people) } if fresh
    end

    private

    def local?(quest) = quest.era == @map.era && quest.region == @map.region

    # Those with a name: an errand without one is nobody's quest.
    def shown = Quest.all.select { it.name && (local?(it) || state(it) != "unknown") }

    def state(quest)
      return "done" if @states[quest.id]&.done?
      return "unknown" if quest.errand?

      (@states[quest.id]&.step.to_i.positive? || heard_of?(quest)) ? "current" : "unknown"
    end

    # Whoever starts it was talked to, and it goes on with somebody else, or with something you haven't got yet.
    def heard_of?(quest)
      next_step = step(quest)
      (quest.starts & @talked.to_a).any? && ((next_step.npcs & quest.starts).empty? || lacking(next_step).any?)
    end

    # Everyone who lives on this map.
    def people = @people ||= @map.map_data.fetch("objects", []).filter_map { it["npc"] }

    # Whom a beginner here has never talked to.
    def strangers
      language = @map.languages.first
      return [] if Level.of(known: @player.vocab.in_language(language).known.count) > BEGINNER

      hiding = Quest.all.select { local?(it) && !@states[it.id]&.done? }.flat_map(&:steps).select(&:hidden).flat_map(&:npcs)
      (people - @talked.to_a - hiding).map { [ it, "talk" ] }
    end

    # Whether what an errand sells is still in the bag.
    def served?(errand) = errand.steps.any? { it.gives && @bag.include?(it.gives) }

    # The step that has to be done next (past any that may be skipped).
    def step(quest) = quest.open_steps(@states[quest.id]&.step.to_i).last

    def entry(quest)
      now = state(quest)
      base = { id: quest.id, state: now, region: quest.region.key, place: quest.era.dream? ? "Insomnia" : quest.region.name, reading: quest.reading? }
      return base if now == "unknown"

      base.merge(name: quest.name, title: (said(quest.title_fr) if quest.title_fr), progress: [ now == "done" ? quest.size : @states[quest.id]&.step.to_i, quest.size ],
                 trophies: now == "done" ? quest.trophies.map { Catalogue.item(it).as_wire } : [], next: (following(quest) if now == "current"))
    end

    # What to do next in +quest+: who to see or what to find (with pictures), and a hint.
    def following(quest)
      step = step(quest)
      things = lacking(step)
      hint = things.any? ? find(things) : (step.card ? read(step.npcs) : talk_to(step.npcs))
      hint = hint.merge(hint: step.hint, words: (said(step.hint_fr) if step.hint_fr)) if step.hint && (things.empty? || step.action)
      { **hint, reading: quest.reading? }
    end

    def lacking(step) = step.action == "take" ? [ step.gives ] : step.takes - @bag

    # Who to see for +step+: whoever finishes it, or whoever gives what's still missing.
    def seek(step)
      missing = lacking(step)
      return step.npcs if missing.empty?

      Quest.all.select { local?(it) }.flat_map(&:steps).select { missing.include?(it.gives) && it.action.nil? }.flat_map(&:npcs).uniq
    end

    def talk_to(ids)
      people = ids.map { Persona.fetch(it) }
      names = people.map(&:latin_name)
      { people: people.map { { id: it.id, name: it.latin_name } }, things: [], hint: people.any? ? "Talk to #{names.to_sentence(two_words_connector: " or ", last_word_connector: " or ")}." : nil,
        words: (said("Parle à #{names.join(" ou ")}.") if french? && people.any?) }
    end

    def read(ids)
      names = ids.map { Persona.fetch(it).latin_name }
      talk_to(ids).merge(hint: "Read #{names.to_sentence}'s card.", words: (said("Lis la carte de #{names.join(" et de ")}.") if french?))
    end

    def find(keys)
      items = keys.map { Catalogue.item(it) }
      words = said("Trouve : #{items.map { it.words["fr"] }.join(", ")}.") if french?
      { people: [], things: items.map(&:as_wire), hint: "Find: #{items.map(&:name).join(", ")}.", words: }
    end

    def french? = @map.languages.map(&:code) == [ "fr" ]

    # French with each word to look up, as on a sign.
    def said(text) = Signs.words(Signs.spaced(text), also: self.class.names)

    # People and things by name, which the signs' glossary hasn't.
    def self.names
      @names ||= Persona.all.select { it.era.dream? }.to_h { [ it.latin_name, [ it.latin_name, "(a name)", "nom propre" ] ] }
                        .merge(Catalogue.items.values.to_h { [ it.words["fr"], [ it.words["fr"], it.name, "n." ] ] })
    end
  end
end
