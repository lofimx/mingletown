# A country (or Québec) the world has places in, each with its meditation
# centre (+centre+: that map's slug), a flag (the icon pl-icon-flag_<key>) and
# the languages people speak there, by era: its own and Pali, first the one
# chosen unless the player picks the other. Only India has an ancient era.
# +locale+ marks (and voices) words in its own modern language: Québec's
# French is fr-CA, France's fr-FR. Gallia is in the dream realm.
Pali::Region = Data.define(:key, :name, :native_name, :locale, :centre, :language_codes) do
  self::DEFAULT = "india" # what a map, persona, quest or model without a region is

  def self.all = self::ALL

  # The countries of the waking world: each has a centre, and you can begin there.
  def self.waking = all.select(&:centre)

  def self.fetch(key)
    self::ALL.find { it.key == key.to_s } or raise KeyError, "no region #{key.inspect}"
  end

  # The languages spoken here in +era+; none where the region has no such era.
  def languages(era) = language_codes.fetch(era.key, []).map { Pali::Language.fetch(it) }

  def speaks?(language, era) = language_codes.fetch(era.key, []).include?(language.code)

  def era?(era) = language_codes.key?(era.key)

  # Its own language in its latest era (not Pali, which every waking country speaks too).
  def local = Pali::Language.fetch(language_codes.values.last.find { it != "pi" })

  # The BCP 47 tag for +language+'s words here, where the region decides it (French); nil elsewhere.
  def locale_of(language) = (locale if language == local)
end

Pali::Region::ALL = [
  Pali::Region.new(key: "india", name: "India", native_name: "भारत", locale: "hi-IN", centre: "sineru",
                   language_codes: { "ancient" => %w[ pi sa ], "modern" => %w[ hi pi ] }),
  Pali::Region.new(key: "quebec", name: "Québec", native_name: "Québec", locale: "fr-CA", centre: "suttama", language_codes: { "modern" => %w[ fr pi ] }),
  Pali::Region.new(key: "france", name: "France", native_name: "France", locale: "fr-FR", centre: "mahi", language_codes: { "modern" => %w[ fr pi ] }),
  Pali::Region.new(key: "japan", name: "Japan", native_name: "日本", locale: "ja-JP", centre: "adicca", language_codes: { "modern" => %w[ ja pi ] }),
  # The dream realm's first country (era dream only): no centre, no flag.
  Pali::Region.new(key: "gallia", name: "Gallia", native_name: "Gallia", locale: "fr-FR", centre: nil, language_codes: { "dream" => %w[ fr ] })
].freeze
