# Pali, Sanskrit and Hindi between Latin letters and Devanagari, on the
# server (speech, logs, admin pages). The same rules as the browser's
# app/frontend/pali/core/Script.ts, from the same tables (scripts.json), and
# tested against the same fixture. Canonical text is Latin: IAST for Pali and
# Sanskrit, ISO 15919 for Hindi.
module Pali::Script
  TABLES = JSON.parse(Rails.root.join("app/frontend/pali/core/scripts.json").read)
  VIRAMA = "\u094D"
  NUKTA = "\u093C"
  DIGITS = "०१२३४५६७८९"
  HIATUS = { "ï" => "i", "ü" => "u" }.freeze
  PUNCTUATION = TABLES["punctuation"].to_h.freeze
  FROM_PUNCTUATION = PUNCTUATION.invert.freeze

  Segment = Data.define(:kind, :latin)

  Letters = Data.define(:vowels, :consonants, :marks, :keys, :from_independent, :from_sign, :from_consonant, :from_mark) do
    def self.for(code)
      t = TABLES.fetch(code)
      vowels = t["vowels"].to_h { |latin, independent, sign| [ latin, { independent:, sign: } ] }
      consonants = t["consonants"].to_h
      marks = t["marks"].to_h
      new(vowels:, consonants:, marks:,
          keys: (vowels.keys + consonants.keys + marks.keys + PUNCTUATION.keys).sort_by { -it.length },
          from_independent: t["vowels"].to_h { |latin, independent, _| [ independent, latin ] },
          from_sign: t["vowels"].reject { |_, _, sign| sign.empty? }.to_h { |latin, _, sign| [ sign, latin ] },
          from_consonant: consonants.invert, from_mark: marks.invert)
    end
  end

  LETTERS = %w[ pi sa hi ].to_h { [ it, Letters.for(it) ] }.freeze

  module_function

  def segments(latin, language)
    l = LETTERS.fetch(language.code)
    text = latin.unicode_normalize(:nfc).downcase
    out = []
    i = 0
    while i < text.length
      if (hiatus = HIATUS[text[i]])
        out << Segment.new(kind: :vowel, latin: hiatus)
        i += 1
        next
      end
      key = l.keys.find { text[i, it.length] == it }
      unless key
        out << Segment.new(kind: :other, latin: text[i])
        i += 1
        next
      end
      kind = if l.consonants.key?(key) then :consonant elsif l.vowels.key?(key) then :vowel elsif l.marks.key?(key) then :mark else :other end
      out << Segment.new(kind:, latin: key)
      i += key.length
    end
    out
  end

  def to_devanagari(latin, language)
    l = LETTERS.fetch(language.code)
    out = +""
    pending = false # a consonant waiting for its vowel
    segments(latin, language).each do |s|
      if s.kind == :vowel
        vowel = l.vowels.fetch(s.latin)
        out << (pending ? vowel[:sign] : vowel[:independent])
        pending = false
        next
      end
      out << VIRAMA if pending
      pending = s.kind == :consonant
      out << case s.kind
      when :consonant then l.consonants.fetch(s.latin)
      when :mark then l.marks.fetch(s.latin)
      else PUNCTUATION.fetch(s.latin, s.latin)
      end
    end
    pending ? out << VIRAMA : out
  end

  def to_latin(devanagari, language)
    l = LETTERS.fetch(language.code)
    chars = devanagari.unicode_normalize(:nfc).chars
    out = +""
    i = 0
    while i < chars.length
      c = chars[i]
      # A nukta letter the language doesn't have (Hindi's ड़ or फ़ in Pali) is read as its plain letter.
      if chars[i + 1] == NUKTA
        c += NUKTA if l.from_consonant.key?(c + NUKTA)
        i += 1
      end
      if (consonant = l.from_consonant[c])
        out << consonant
        nxt = chars[i + 1]
        if nxt == VIRAMA
          i += 1
        elsif l.from_sign.key?(nxt)
          out << l.from_sign.fetch(nxt)
          i += 1
        else
          out << "a"
        end
      elsif (independent = l.from_independent[c])
        apart = out.end_with?("a") && %w[ i u ].include?(independent)
        out << (apart ? HIATUS.key(independent) : independent)
      else
        out << (l.from_mark[c] || FROM_PUNCTUATION[c] || DIGITS.index(c)&.to_s || c)
      end
      i += 1
    end
    out
  end

  # What a learner typed (IAST, Velthuis ASCII or Devanagari), as canonical
  # Latin; Hindi typed in Latin gets each word's final inherent a back.
  # French is only NFC, Japanese has its widths folded: neither's words change.
  def normalise(typed, language)
    return Pali::Japanese.normalise(typed) if language.japanese?
    return typed.unicode_normalize(:nfc) unless language.indic?

    return to_latin(typed, language) if typed.match?(/[\u0900-\u097F]/)

    text = typed.unicode_normalize(:nfc).downcase
    TABLES["velthuis"].each { |ascii, latin| text = text.gsub(ascii, latin) }
    text = text.tr("ṁ", "ṃ")
    language.code == "hi" ? with_final_a(text, language) : text
  end

  def with_final_a(text, language)
    segs = segments(text, language)
    segs.each_with_index.map do |s, i|
      word_ends = segs[i + 1].nil? || segs[i + 1].kind == :other
      s.kind == :consonant && word_ends ? "#{s.latin}a" : s.latin
    end.join
  end
end
