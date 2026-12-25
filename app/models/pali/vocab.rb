module Pali
  # One word (a lemma) a player has met in one language: how often an NPC
  # said it to them (seen), they looked it up (glossed) and they used it
  # themselves (produced), with its meaning (and, in Japanese, the
  # dictionary form's reading, where it can be told) and who they first met it from.
  # A word is known once they've used it, or seen it KNOWN_AFTER times.
  class Vocab < ApplicationRecord
    self.table_name = "pl_vocab"

    KNOWN_AFTER = 3
    MAX_LEMMA = 60
    ENGLISH = "(English)".freeze # the gloss Pali::Reply gives an English word

    belongs_to :player

    scope :known, -> { where("produced > 0 OR seen >= ?", KNOWN_AFTER) }
    scope :in_language, ->(language) { where(language: language.code) }

    def known? = produced.positive? || seen >= KNOWN_AFTER

    # Counts one turn: the words the NPC said (+said+, Pali::Reply#say
    # tokens) and the learner's own (+heard+, but not English), met from
    # +source+ (a persona id). One statement, however many words.
    def self.count(player, language, said:, heard:, source:, now: Time.current)
      rows = {}
      tally = lambda do |token, field|
        lemma = lemma_of(token) or return
        row = rows[lemma] ||= { player_id: player.id, language: language.code, lemma:, reading: reading_of(token, lemma),
                                gloss: token["gloss"].presence&.first(120), seen: 0,
                                glossed: 0, produced: 0, source:, first_seen_at: now, last_seen_at: now }
        row[field] += 1
      end
      said.each { tally.(it, :seen) }
      heard.reject { it["gloss"] == ENGLISH }.each { tally.(it, :produced) }
      return if rows.empty?

      upsert_all(rows.values, unique_by: %i[ player_id language lemma ], record_timestamps: false, on_duplicate: Arel.sql(<<~SQL))
        seen = pl_vocab.seen + EXCLUDED.seen, produced = pl_vocab.produced + EXCLUDED.produced,
        gloss = COALESCE(pl_vocab.gloss, EXCLUDED.gloss), reading = COALESCE(pl_vocab.reading, EXCLUDED.reading), last_seen_at = EXCLUDED.last_seen_at
      SQL
    end

    # They opened a word's gloss.
    def self.glossed(player, language, lemma)
      lemma = normalise(lemma) or return
      where(player:, language: language.code, lemma:).update_all("glossed = glossed + 1")
    end

    # A word's lemma, as stored (nil for punctuation and lemma-less tokens).
    def self.lemma_of(token)
      normalise(token["lemma"]) if token["text"].to_s.match?(/\p{L}/)
    end

    def self.reading_of(token, lemma)
      Japanese.lemma_reading(lemma, token["text"], token["reading"]) if token["reading"]
    end

    def self.normalise(lemma)
      lemma.to_s.unicode_normalize(:nfc).strip.downcase.presence&.then { it.length <= MAX_LEMMA ? it : nil }
    end
  end
end
