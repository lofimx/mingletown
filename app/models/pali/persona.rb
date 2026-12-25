# An NPC's character, from app/models/pali/npcs/<id>.yml: who they are, how
# they speak, what they know, and the level of language they use with a
# newcomer. Names differ by language (Bhaddā in Pali, Bhadrā in Sanskrit).
class Pali::Persona
  FIELDS = %i[ role personality speech knows relationships day quest_hooks ].freeze
  DIR = Rails.root.join("app/models/pali/npcs")

  attr_reader :id, :era, :map, :newcomer_level, :voice, :at, :places, *FIELDS

  def self.all
    @all ||= Dir[DIR.join("*.yml")].sort.map { new(File.basename(it, ".yml"), YAML.load_file(it)) }.freeze
  end

  def self.fetch(id) = all.find { it.id == id.to_s } || raise(KeyError, "no persona #{id.inspect}")

  def initialize(id, data)
    @id = id
    @era = Pali::Era.fetch(data.fetch("era"))
    @map = data["map"]
    @names = data.fetch("names")
    @newcomer_level = data.fetch("newcomer_level", 1)
    @voice = data.fetch("voice", {}).slice("name", "speed").freeze # how the browser speaks them (phase 7)
    @at = data["at"] # the hall they stand in, if any
    @places = Array(data["places"]).freeze # the models they talk about, all on their map
    FIELDS.each { instance_variable_set("@#{it}", data[it.to_s]) }
  end

  def name(language) = @names[language.code]

  # Their name in each of their era's languages, by code.
  def names = @names.slice(*era.language_codes)

  # Their character model, under public/pali/assets (script/pali/build_models.ts).
  def model = "characters/npc/#{id}"

  def speaks?(language) = era.speaks?(language)

  # The persona's part of the system prompt, in English (the model's
  # instructions), naming them as they're called in the conversation's language.
  def to_prompt(language)
    lines = [ "# Who you are", "", "Your name is #{name(language)}.", "", "About you (as others would describe you): #{role}", "", "Personality: #{personality}", "", "How you speak: #{speech}" ]
    lines += [ "", "What you know:", *Array(knows).map { "- #{it}" } ] if knows.present?
    lines += [ "", "People you know:", *Array(relationships).map { "- #{it}" } ] if relationships.present?
    lines += [ "", "Your day: #{day}" ] if day.present?
    lines += [ "", "Things you might ask a newcomer to help with:", *Array(quest_hooks).map { "- #{it}" } ] if quest_hooks.present?
    lines.join("\n")
  end
end
