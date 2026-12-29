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
  #   read_card {x, z, text, typed, at}: they read the card held up there
  #       (Pali::Reading) → card_read {npc, step, read}
  #   choose_card {x, z, picture, at}: and chose its picture → quest {...}, or
  #       card_wrong {npc, step, picture}
  #   glossed {language, lemma}: they looked a word up (Pali::Vocab)
  #   words {} → words {languages: [{code, level, words: [{lemma, reading, gloss, from, known}]}]}
  #       for the languages spoken here, newest first
  # The reply job sends quest {quest, step, done, given, taken, by, progress} on the
  # player's own stream when an NPC's events finish a step. A journal
  # {quests, marks, up, escorts} (Pali::Journal) comes before each one.
  #
  # Sleeping, spells and monsters: Pali::DreamActions. The underground
  # rollercoaster, eating and merveilles: Pali::UndergroundActions. Handing
  # things over: Pali::GiftActions. The witch's castle: Pali::CastleActions.
  class MapChannel < ApplicationCable::Channel
    include Framework::MapChannelActions
    include DreamActions
    include UndergroundActions
    include GiftActions
    include CastleActions

    HISTORY = 20 # lines the panel shows on opening
    WORDS = 500 # per language, in the "Words I know" list

    def subscribed
      super
      return unless joined?

      stream_from Conversation.stream(@player)
      transmit({ type: "deeds", deeds: Deed.wire(@player, @map) }) if dreaming?
      settle_in if @map.castle?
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

      put(persona, language, text, gift: (Gift.offered(text, @player.bag(@map.era)) if gifts?))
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
      quest(outcome) if outcome
    end

    def read_card(data)
      card, persona = held_up(data)
      transmit({ type: "card_read", npc: persona.id, step: card.step.id, read: card.read?(clean(data["text"]), typed: data["typed"] == true) }) if card
    end

    def choose_card(data)
      card, persona = held_up(data)
      return unless card
      return transmit({ type: "card_wrong", npc: persona.id, step: card.step.id, picture: data["picture"].to_s }) unless card.right?(data["picture"])

      outcome = Quests.new(@player.reload).card(card.quest, card.step)
      quest(outcome) if outcome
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

    # Says +text+ to +persona+ for the learner, perhaps holding something out (+gift+); the reply comes later.
    def put(persona, language, text, gift: nil)
      conversation = Conversation.with(@player, persona)
      return transmit({ type: "npc_busy", npc: persona.id }) if conversation.pending?

      said = conversation.utterances.create!(speaker: "learner", language: language.code, text:, events: gift ? [ gift.as_event ] : [])
      transmit({ type: "said", npc: persona.id, utterance: said.as_wire })
      hand(gift, persona) if gift
      NpcReplyJob.perform_later(said.id)
    end

    # How much help to give with reading Japanese (the client's core/Japanese.ts).
    def reading_help
      japanese = @map.languages.find(&:japanese?) or return {}
      { level: Learner.for(@player, japanese).level, known: @player.vocab.in_language(japanese).known.limit(WORDS).pluck(:lemma) }
    end

    def take(usable)
      item = Catalogue.item(usable["item"]) or return
      x, z = usable.values_at("x", "z")
      result = Taking.call(@player.reload, item, taken: dreaming? && Deed.at(@player, @map, x, z).present?)
      Deed.note(@player, @map, x, z, "taken") if dreaming? && !result.refused && !usable["plenty"]
      if result.outcome then quest(result.outcome)
      elsif result.kept
        journal
        transmit({ type: "took", item: item.as_wire })
      else transmit({ type: "not_taken", item: item.key, reason: result.refused })
      end
    end

    # The card whoever's at {x, z} holds up, and who they are.
    def held_up(data)
      return unless joined?

      arrive(data)
      persona = person(data) or return
      card = Reading.for(@player, persona) or return
      [ card, persona ]
    end

    # A quest step done: where that leaves you, and what happened.
    def quest(outcome)
      crowned = Castle.crown(@player)
      journal
      [ outcome, crowned ].compact.each { transmit({ type: "quest", **Journal.new(@player, @map).told(it) }) }
    end

    # Rooms of a castle are its owner's (Pali::Castle).
    def place(player) = @map.hosted_by(player.host)

    def journal = transmit({ type: "journal", **Journal.new(@player, @map).as_wire })

    # What's on the cell in +data+, near or not.
    def peek(data)
      x = Integer(data["x"], exception: false)
      z = Integer(data["z"], exception: false)
      fresh_map.usable_at(x, z) if x && z
    end

    def local_language(data) = @map.languages.find { it.code == data["language"] }

    def space = @map.space

    # The persona of the person at {x, z}, if they're within reach: whoever
    # the player brought there (Pali::Escort) is there and not at home.
    def person(data)
      x, z = data.values_at("x", "z")
      brought = Escort.settled_at(@player, @map, x, z)
      return brought if brought && Framework::Reach.within?({ "x" => @player.x, "z" => @player.z }, x, z, kind: "npc")

      usable = reachable(data)
      return Persona.fetch(usable["npc"]) if usable&.dig("kind") == "npc" && here?(usable)

      out_of_reach(data) unless usable
      nil
    end

    # Whether they're here: someone who only comes once something's done has
    # come (an object's awaits), and nobody the player brought away.
    def here?(usable)
      return false if Escort.of(@player).any? { it.persona.id == usable["npc"] }

      awaits = @map.awaiting_at(usable["x"], usable["z"])&.fetch("awaits") or return true
      Deed.at(@player, @map, awaits["x"], awaits["z"])&.kind.in?(%w[ befriended cleared ])
    end

    def not_said(persona, reason) = transmit({ type: "not_said", npc: persona.id, reason: })

    # One line of plain text: NFC, ṃ for ṁ, spaces collapsed, no control characters.
    def clean(text) = text.to_s.unicode_normalize(:nfc).tr("ṁṀ", "ṃṂ").gsub(/[[:cntrl:]]/, " ").squish
  end
end
