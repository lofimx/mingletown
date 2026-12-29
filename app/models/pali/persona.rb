# An NPC's character, from app/models/pali/npcs/<id>.yml: who they are, how
# they speak, what they know, and the level of language they use with a
# newcomer. They live in one era and region, on one map, and speak the
# languages spoken there. Names differ by language (Bhaddā in Pali, Bhadrā in
# Sanskrit); a Japanese one comes with its reading (ja-Hira).
class Pali::Persona
  FIELDS = %i[ role personality speech knows relationships day quest_hooks ].freeze
  DIR = Rails.root.join("app/models/pali/npcs")

  attr_reader :id, :era, :region, :map, :newcomer_level, :voice, :at, :places, :mark, *FIELDS

  def self.all
    @all ||= Dir[DIR.join("*.yml")].sort.map { new(File.basename(it, ".yml"), YAML.load_file(it)) }.freeze
  end

  def self.fetch(id) = all.find { it.id == id.to_s } || raise(KeyError, "no persona #{id.inspect}")

  def initialize(id, data)
    @id = id
    @era = Pali::Era.fetch(data.fetch("era"))
    @region = Pali::Region.fetch(data.fetch("region", Pali::Region::DEFAULT))
    @map = data["map"]
    @names = data.fetch("names")
    @newcomer_level = data.fetch("newcomer_level", 1)
    @voice = data.fetch("voice", {}).slice("name", "pali", "speed").freeze # how the browser speaks them: a voice of their language's engine, and abroad one for their Pali
    @at = data["at"] # the hall they stand in, if any
    @places = Array(data["places"]).freeze # the models they talk about, all on their map
    @mark = data["mark"] # what's over their head when there's something new to do with them, if not the usual (Pali::Journal::MARKS)
    FIELDS.each { instance_variable_set("@#{it}", data[it.to_s]) }
  end

  def name(language) = @names[language.code]

  # What they speak, their own first.
  def languages = region.languages(era)

  # Their name in each language they speak, by code (and a Japanese name's reading).
  def names = @names.slice(*languages.map(&:code), "ja-Hira")

  # Their name in Latin letters, for English sentences.
  def latin_name
    return Pali::Japanese.romaji(@names["ja-Hira"]).split(/(?=[ ・])/).map { it.sub(/\p{L}/, &:upcase) }.join.tr("・", " ") if region.local.japanese?

    name(languages.find { it.code != "hi" })
  end

  # Their character model, under public/pali/assets (script/pali/build_models.ts).
  def model = "characters/npc/#{id}"

  def speaks?(language) = region.speaks?(language, era)

  # The persona's part of the system prompt, in English (the model's
  # instructions), naming them as they're called in the conversation's language.
  def to_prompt(language)
    called = [ name(language), ("(#{@names["ja-Hira"]})" if language.japanese? && @names["ja-Hira"]) ].compact.join(" ")
    lines = [ "# Who you are", "", "Your name is #{called}.", "", "About you (as others would describe you): #{role}", "", "Personality: #{personality}", "", "How you speak: #{speech}" ]
    lines += [ "", "What you know:", *Array(knows).map { "- #{it}" } ] if knows.present?
    lines += [ "", "People you know:", *Array(relationships).map { "- #{it}" } ] if relationships.present?
    lines += [ "", "Your day: #{day}" ] if day.present?
    lines += [ "", "Things you might ask a newcomer to help with:", *Array(quest_hooks).map { "- #{it}" } ] if quest_hooks.present?
    lines.join("\n")
  end
end
