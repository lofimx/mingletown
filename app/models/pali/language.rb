# A language NPCs speak, and how it's written: Pali and Sanskrit in IAST
# (the canonical form everything is stored and compared in); Hindi in
# Devanagari, which models write far more reliably; French in its own
# spelling; Japanese as the Japanese write it, each word with its reading in
# kana (Pali::Reply). +script+ is :iast, :devanagari, :latin or :japanese.
Pali::Language = Data.define(:code, :name, :native_name, :script) do
  def self.all = self::ALL

  def self.fetch(code)
    self::ALL.find { it.code == code.to_s } or raise KeyError, "no language #{code.inspect}"
  end

  def iast? = script == :iast

  def japanese? = script == :japanese

  # Written in Latin letters or Devanagari, as the player chooses (Pali::Script's tables).
  def indic? = %i[ iast devanagari ].include?(script)

  # What the script is called, to a model.
  def script_name = self.class::SCRIPT_NAMES.fetch(script)

  # Whether a space comes between two words or marks said one after the
  # other. Words are spaced; punctuation sticks to the word before it, except
  # opening quotes and brackets, which stick to the word after. In French an
  # elided word sticks to the next (l'école) and a hyphen to the one before
  # (as-tu); Japanese has no spaces.
  def spaced?(before, after)
    return false if japanese? || before.match?(self.class::OPENING)
    return false if script == :latin && (before.match?(/\p{L}['’]\z/) || after.match?(/\A[-‑]\p{L}/) || before.match?(/\p{L}[-‑]\z/))

    after.match?(/\p{L}/) || after.match?(self.class::OPENING) || (script == :latin && after.match?(/\A\p{N}/))
  end

  # The BCP 47 tag for +text+ as it's stored. Pali::Region#locale_of narrows French's.
  def tag
    case script
    when :iast then "#{code}-Latn"
    when :devanagari then "#{code}-Deva"
    else code
    end
  end
end

Pali::Language::OPENING = /\A[“‘«(\[]\z/

Pali::Language::SCRIPT_NAMES = { iast: "IAST", devanagari: "Devanagari", latin: "French spelling (Latin letters)", japanese: "Japanese script (kanji and kana)" }.freeze

Pali::Language::ALL = [
  Pali::Language.new(code: "pi", name: "Pali", native_name: "Pāli", script: :iast),
  Pali::Language.new(code: "sa", name: "Sanskrit", native_name: "Saṃskṛtam", script: :iast),
  Pali::Language.new(code: "hi", name: "Hindi", native_name: "हिन्दी", script: :devanagari),
  Pali::Language.new(code: "fr", name: "French", native_name: "Français", script: :latin),
  Pali::Language.new(code: "ja", name: "Japanese", native_name: "日本語", script: :japanese)
].freeze
