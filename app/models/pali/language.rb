# A language NPCs speak: Pali, Sanskrit or Hindi. Pali and Sanskrit are
# written in IAST (the canonical form everything is stored and compared in);
# Hindi in Devanagari, which models write far more reliably.
Pali::Language = Data.define(:code, :name, :native_name, :script) do
  def self.all = self::ALL

  def self.fetch(code)
    self::ALL.find { it.code == code.to_s } or raise KeyError, "no language #{code.inspect}"
  end

  def latin? = script == :latin
end

Pali::Language::ALL = [
  Pali::Language.new(code: "pi", name: "Pali", native_name: "Pāli", script: :latin),
  Pali::Language.new(code: "sa", name: "Sanskrit", native_name: "Saṃskṛtam", script: :latin),
  Pali::Language.new(code: "hi", name: "Hindi", native_name: "हिन्दी", script: :devanagari)
].freeze
