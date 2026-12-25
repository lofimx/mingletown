# What the NPC knows about the learner it's talking to: their level (1–5) in
# the conversation's language, the words (lemmas) they know best, and the
# newest ones, which NPCs repeat so they stick. The last part of the system
# prompt, since it changes from turn to turn (everything before it is cached).
Pali::Learner = Data.define(:level, :known, :recent) do
  self::HEADING = "# The learner"
  self::KNOWN = 40
  self::RECENT = 8
  self::ENGLISH_LINES = 20

  # From the learner model (Pali::Vocab): a newcomer, who knows no words
  # yet, gets the persona's newcomer level.
  def self.for(player, language, newcomer_level: 1)
    words = Pali::Vocab.where(player:).in_language(language)
    count = words.known.count
    level = count.zero? ? newcomer_level : Pali::Level.of(known: count, english_share: english_share(player, language))
    new(level:, known: words.known.order(Arel.sql("produced * 3 + seen DESC"), :lemma).limit(self::KNOWN).pluck(:lemma),
        recent: words.order(first_seen_at: :desc, id: :desc).limit(self::RECENT).pluck(:lemma))
  end

  # The share of their last lines in +language+ (to anyone) written in English.
  def self.english_share(player, language)
    events = Pali::Utterance.joins(:conversation).where(pl_conversations: { player_id: player.id })
                            .where(speaker: "npc", language: language.code).where.not(status: "tired")
                            .reorder(id: :desc).limit(self::ENGLISH_LINES).pluck(:events)
    return 0.0 if events.empty?

    events.count { |list| list.any? { it["type"] == "english" } }.fdiv(events.size)
  end

  def to_prompt
    [
      self.class::HEADING, "",
      "Level #{level} of 5.",
      "Words they know best: #{known.presence&.join(", ") || "no words yet (a complete newcomer)"}.",
      ("Words they met most recently (use them again): #{recent.join(", ")}." if recent.present?)
    ].compact.join("\n")
  end
end
