module Pali
  # Reading quests (plans/2026-12-26-4-reading-quests.md): somebody holds up
  # a card, the learner reads it aloud or types it, then chooses its picture
  # out of three. This is one card: whose turn it is, whether what was read
  # is near enough, and whether the picture is right (which finishes its
  # step, Pali::Quests#card). A quest's step is a card when its action is
  # "card": text, picture and others are its words and pictures
  # (app/frontend/pali/core/pictures.json).
  #
  # The three tries before you may go on anyway are counted in the browser:
  # nothing's at stake but a few coins, and nobody should be stuck here.
  Reading = Data.define(:quest, :step) do
    # The card +persona+ holds up to +player+ now, or nil.
    def self.for(player, persona) = open(player).find { it.step.npcs.include?(persona.id) && it.quest.region == persona.region }

    # Every card held up to +player+ now, one a quest.
    def self.open(player)
      states = QuestState.where(player:).index_by(&:quest)
      Quest.all.select(&:reading?).filter_map do |quest|
        state = states[quest.id]
        new(quest:, step: quest.steps[state&.step.to_i]) unless state&.done?
      end
    end

    # By persona, for +era+ and +region+, as the client shows them.
    def self.wire(player, era, region)
      open(player).select { it.quest.era == era && it.quest.region == region }.reverse.flat_map { |card| card.step.npcs.map { [ it, card.as_wire ] } }.to_h
    end

    # How alike +text+ and +said+ are, by their letters (0 to 1), whatever the accents, capitals, marks and spaces.
    def self.alike(text, said)
      wanted, heard = [ text, said ].map { Spells.plain(it).delete(" ") }
      return 0.0 if wanted.empty? || heard.empty?

      1.0 - DidYouMean::Levenshtein.distance(wanted, heard).to_f / [ wanted.size, heard.size ].max
    end

    def text = step.card["text"]

    # Whether +said+ is it: nearly all of it if it was typed; most of
    # it if it was heard, for a child's voice is often misheard.
    def read?(said, typed: false)
      said = said.to_s.first(300)
      [ Recital.accuracy(text, said), self.class.alike(text, said) ].max >= (typed ? 0.8 : 0.6)
    end

    def right?(picture) = picture == step.card["picture"]

    # Its pictures, always in the same order, which isn't telling.
    def choices = [ step.card["picture"], *step.card["others"] ].sort_by { Digest::MD5.hexdigest("#{quest.id}#{step.id}#{it}") }

    def as_wire
      { quest: quest.id, step: step.id, text:, language: "fr", progress: [ quest.index(step), quest.size ],
        choices: choices.map { { key: it, name: Pictures.name(it), picture: Pictures.still(it) } } }
    end
  end
end
