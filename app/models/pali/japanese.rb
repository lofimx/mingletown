# Japanese on the server: whether text and readings are written as they
# should be, words' readings, and rōmaji (modified Hepburn) from them. The
# same rules as the browser's app/frontend/pali/core/Japanese.ts, tested
# against the same fixture (test/fixtures/files/pali/japanese_pairs.json).
# A reading is a word's kana: hiragana, or katakana for a katakana word.
module Pali::Japanese
  KANA = /\A[\p{Hiragana}\p{Katakana}ー・]+\z/
  WRITTEN = /\A[\p{Han}\p{Hiragana}\p{Katakana}ー・々〆ヶ\p{N}\p{Latin}]+\z/
  ABBREVIATION = /\A[A-Z]{1,3}\z/ # JR, TV: what signs in Japan say too
  JAPANESE = /[\p{Han}\p{Hiragana}\p{Katakana}]/

  KANA_TABLE = JSON.parse(Rails.root.join("app/frontend/pali/core/kana.json").read).freeze
  ROMAJI = KANA_TABLE.fetch("romaji").freeze
  PARTICLES = KANA_TABLE.fetch("particles").freeze
  SAID = KANA_TABLE.fetch("said").freeze
  LONG = { "a" => "ā", "i" => "ii", "u" => "ū", "e" => "ē", "o" => "ō" }.freeze
  IRREGULAR = { "来る" => "くる" }.freeze

  module_function

  def written?(text) = text.match?(ABBREVIATION) || (text.match?(WRITTEN) && text.match?(JAPANESE))

  def kana?(text) = text.to_s.match?(KANA)

  # NFKC: half-width katakana made full, full-width letters and digits plain.
  def normalise(text) = text.unicode_normalize(:nfkc)

  def hiragana(kana) = kana.tr("ァ-ヶ", "ぁ-ゖ")

  def particle?(grammar) = grammar.to_s.match?(/\bparticle\b/i)

  # A dictionary form's reading, from a form of it as said and that form's
  # reading (食べます, たべます → 食べる: たべる); nil when it can't be told.
  def lemma_reading(lemma, text, reading)
    return lemma if kana?(lemma)
    return IRREGULAR[lemma] if IRREGULAR.key?(lemma)
    return if reading.blank?
    return reading if lemma == text

    stem = lemma.each_char.zip(text.each_char).take_while { |a, b| a == b }.map(&:first).join
    ending, said = lemma[stem.length..], text[stem.length..]
    return if stem.empty? || !(ending.empty? || kana?(ending)) || !hiragana(reading).end_with?(hiragana(said))

    reading[0, reading.length - said.length] + ending
  end

  # A reading as it's said, in hiragana: the particles は, へ and を, and
  # words that end in one (こんにちは), are written one way and said another.
  def said(reading, grammar = nil)
    kana = hiragana(reading)
    (PARTICLES[kana] if particle?(grammar)) || SAID[kana] || kana
  end

  # A word's reading in modified Hepburn.
  def romaji(reading, grammar = nil)
    kana = said(reading, grammar)
    letters(kana, final_u: final_u_said?(kana, grammar))
  end

  # A final う is its own sound in a verb's plain form (思う: omou), not a long vowel (行こう, 行きましょう).
  def final_u_said?(kana, grammar)
    grammar.to_s.match?(/\bverb\b/i) && !grammar.match?(/volitional/i) && !kana.end_with?("ょう")
  end

  # A line of tokens in rōmaji, spaced.
  def romaji_line(tokens)
    tokens.map { [ it["reading"] ? romaji(it["reading"], it["grammar"]) : it["text"], it["text"].match?(/\p{L}|\p{N}/) ] }
          .reduce("") { |line, (text, word)| word && line.present? && !line.end_with?("「", "“", "(") ? "#{line} #{text}" : "#{line}#{text}" }
          .tr("。、？！「」", ".,?!“”")
  end

  def letters(kana, final_u:)
    out = +""
    double = false
    i = 0
    while i < kana.length
      pair = kana[i, 2]
      key = pair.length == 2 && ROMAJI.key?(pair) ? pair : kana[i]
      i += key.length
      case key
      when "っ" then double = true
      when "ー" then lengthen(out)
      when "ん" then out << (kana[i].to_s.match?(/[あいうえおやゆよ]/) ? "n'" : "n")
      else
        sound = ROMAJI.fetch(key, key)
        if double
          sound = (sound.start_with?("ch") ? "t" : sound[0]) + sound if sound.match?(/\A[^aiueo]/)
          double = false
        end
        own_u = final_u && key == "う" && i == kana.length
        long_vowel?(out, key) && !own_u ? lengthen(out) : out << sound
      end
    end
    out
  end

  # おう, おお and うう are one long vowel, ああ and ええ too; えい and いい stay as they're spelled.
  def long_vowel?(out, key)
    case key
    when "う" then out.match?(/[ou]\z/)
    when "お" then out.end_with?("o")
    when "あ" then out.end_with?("a")
    when "え" then out.end_with?("e")
    else false
    end
  end

  def lengthen(out)
    long = LONG[out[-1]] or return out
    out[-1] = long
    out
  end
end
