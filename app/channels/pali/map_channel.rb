module Pali
  # Presence, movement and WebRTC signalling for one Pali map (see
  # Framework::MapChannelActions), and talking with the people who live on it.
  #
  # Talking (plans/2026-12-24-pali-first-pass.md, phase 5):
  #   talk {x, z, at}                  → conversation {npc, lines, pending,
  #       level, known}: in Japanese, how its words are written depends on
  #       the learner's level and the words they know (null elsewhere)
  #   say  {x, z, language, text, at}  → said {npc, utterance}, then the
  #       reply on the player's own stream (Pali::NpcTurn); or npc_busy {npc}
  #       while the last line is still being answered, or not_said {npc, reason}.
  # Both need the person within reach (Framework::Reach: across a counter too).
  #
  # Learning and quests (phase 6):
  #   use {x, z, at} on something to take (take: Pali::Taking) → quest
  #       {...} if it finished a quest step, took {item}, or not_taken
  #       {item, reason: "carried" | "not_now"}
  #   travel {x, z, to, at}: meditating at a place that opens your eyes on
  #       other maps, to one of them → travel {to}, and the page for it
  #       places you there (Pali::MapsController); or out_of_reach
  #   finished_story {x, z, at}: they read the story there to its end → quest {...}
  #       if a quest waited for it (Pali::Library)
  #   glossed {language, lemma}: they looked a word up (Pali::Vocab)
  #   words {} → words {languages: [{code, level, words: [{lemma, reading, gloss, from, known}]}]}
  #       for the languages spoken here, newest first
  # The reply job sends quest {quest, step, done, given, taken, by} on the
  # player's own stream when an NPC's events finish a step.
  #
  # Sleeping, spells and monsters: Pali::DreamActions.
  class MapChannel < ApplicationCable::Channel
    include Framework::MapChannelActions
    include DreamActions

    HISTORY = 20 # lines the panel shows on opening
    WORDS = 500 # per language, in the "Words I know" list

    def subscribed
      super
      return unless joined?

      stream_from Conversation.stream(@player)
      transmit({ type: "deeds", deeds: Deed.wire(@player, @map) }) if dreaming?
    end

    def talk(data)
      return unless joined?

      arrive(data)
      persona = person(data) or return
      conversation = Conversation.with(@player, persona)
      transmit({ type: "conversation", npc: persona.id, lines: conversation.utterances.last(HISTORY).map(&:as_wire),
                 pending: conversation.pending?, **reading_help })
    end

    def say(data)
      return unless joined?

      arrive(data)
      persona = person(data) or return
      language = Language.all.find { it.code == data["language"] }
      return not_said(persona, "language") unless language && persona.speaks?(language)

      text = clean(data["text"])
      return not_said(persona, "length") unless text.length.between?(1, TalkConfig.current.max_message)

      conversation = Conversation.with(@player, persona)
      return transmit({ type: "npc_busy", npc: persona.id }) if conversation.pending?

      said = conversation.utterances.create!(speaker: "learner", language: language.code, text:)
      transmit({ type: "said", npc: persona.id, utterance: said.as_wire })
      NpcReplyJob.perform_later(said.id)
    end

    # Pali's own uses (take); the rest are the framework's.
    def use(data)
      return super unless joined? && peek(data)&.dig("kind") == "take"

      arrive(data)
      usable = reachable(data) or return out_of_reach(data)
      take(usable)
    end

    def travel(data)
      return unless joined?

      arrive(data)
      usable = reachable(data)
      return out_of_reach(data) unless usable&.dig("kind") == "meditate"

      way = Array(usable["travel"]).find { it["to"] == data["to"] }
      transmit({ type: "travel", to: way["to"] }) if way && space.maps.live.where(slug: way["to"]).exists?
    end

    def finished_story(data)
      return unless joined?

      arrive(data)
      return out_of_reach(data) unless reachable(data)&.dig("kind") == "story"

      outcome = Quests.new(@player.reload).act("story")
      transmit({ type: "quest", **outcome.as_wire }) if outcome
    end

    def glossed(data)
      return unless joined?

      language = local_language(data) or return
      Vocab.glossed(@player, language, data["lemma"])
    end

    def words(_data = nil)
      return unless joined?

      names = Persona.all.to_h { [ it.id, it.latin_name ] }
      languages = @map.languages.map do |language|
        words = @player.vocab.in_language(language).order(first_seen_at: :desc, id: :desc).limit(WORDS)
        { code: language.code, level: Learner.for(@player, language).level,
          words: words.map { { lemma: it.lemma, reading: it.reading, gloss: it.gloss, from: names[it.source], known: it.known? } } }
      end
      transmit({ type: "words", languages: })
    end

    private

    # How much help to give with reading Japanese (the client's core/Japanese.ts).
    def reading_help
      japanese = @map.languages.find(&:japanese?) or return {}
      { level: Learner.for(@player, japanese).level, known: @player.vocab.in_language(japanese).known.limit(WORDS).pluck(:lemma) }
    end

    def take(usable)
      item = Catalogue.item(usable["item"]) or return
      x, z = usable.values_at("x", "z")
      result = Taking.call(@player.reload, item, taken: dreaming? && Deed.at(@player, @map, x, z).present?)
      Deed.note(@player, @map, x, z, "taken") if dreaming? && !result.refused
      if result.outcome then transmit({ type: "quest", **result.outcome.as_wire })
      elsif result.kept then transmit({ type: "took", item: item.as_wire })
      else transmit({ type: "not_taken", item: item.key, reason: result.refused })
      end
    end

    # What's on the cell in +data+, near or not.
    def peek(data)
      x = Integer(data["x"], exception: false)
      z = Integer(data["z"], exception: false)
      fresh_map.usable_at(x, z) if x && z
    end

    def local_language(data) = @map.languages.find { it.code == data["language"] }

    def space = @map.space

    # The persona of the person at {x, z}, if they're within reach.
    def person(data)
      usable = reachable(data)
      return Persona.fetch(usable["npc"]) if usable&.dig("kind") == "npc" && here?(usable)

      out_of_reach(data) unless usable
      nil
    end

    # Whether someone who only comes once something's done has come (an object's awaits).
    def here?(usable)
      awaits = @map.awaiting_at(usable["x"], usable["z"])&.fetch("awaits") or return true
      Deed.at(@player, @map, awaits["x"], awaits["z"])&.kind.in?(%w[ befriended cleared ])
    end

    def not_said(persona, reason) = transmit({ type: "not_said", npc: persona.id, reason: })

    # One line of plain text: NFC, ṃ for ṁ, spaces collapsed, no control characters.
    def clean(text) = text.to_s.unicode_normalize(:nfc).tr("ṁṀ", "ṃṂ").gsub(/[[:cntrl:]]/, " ").squish
  end
end
