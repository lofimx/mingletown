# A time the world is set in. Each era's NPCs speak two languages, and the
# player chooses which one per conversation.
# +period+ is how the HUD names it, after the place ("Jetavana · the time of the Buddha").
Pali::Era = Data.define(:key, :name, :period, :language_codes) do
  def self.all = self::ALL

  def self.fetch(key)
    self::ALL.find { it.key == key.to_s } or raise KeyError, "no era #{key.inspect}"
  end

  def languages = language_codes.map { Pali::Language.fetch(it) }

  def speaks?(language) = language_codes.include?(language.code)
end

Pali::Era::ALL = [
  Pali::Era.new(key: "ancient", name: "Ancient India, in the time of the Buddha", period: "the time of the Buddha", language_codes: %w[ pi sa ]),
  Pali::Era.new(key: "modern", name: "Today", period: "today", language_codes: %w[ hi pi ])
].freeze
