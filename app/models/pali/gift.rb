# Something a learner holds out to whoever they're talking to, in the dream
# realm: pressed (Pali::GiftActions) or said ("Voici une pomme !"). Food is a
# present, and goes to anybody; anything else only changes hands if a quest
# wants it (Pali::Quests#apply), and otherwise stays in the bag. Kept with
# what was said, as an event of the learner's utterance. Pure.
class Pali::Gift < Data.define(:item)
  GIVING = /\b(?:voici|voila|tiens|tenez|prends|prenez|cadeau|pour (?:toi|vous)|je (?:te |vous )?(?:l[ae] )?(?:donne|offre))\b/
  ARTICLES = %w[ le la les l un une des du de d mon ma mes ].freeze

  def self.of(key) = Pali::Catalogue.item(key)&.then { new(item: it) if it.giveable? }

  # The one kept in +events+, or nil.
  def self.from(events) = Array(events).find { it["type"] == "gift" }&.then { of(it["item"]) }

  # Food in +bag+ (item keys) that +text+ holds out: it's named with a
  # giving word ("Tiens, une pomme !"), or named and nothing else ("la
  # pomme"). Heard is near enough: « paume » is an apple too.
  def self.offered(text, bag)
    return if text.include?("?")

    words = plain(text).scan(/[a-z]+/)
    sounds = words.map { sound(it) }
    bag.filter_map { of(it) }.select(&:food?).find do |gift|
      name = plain(gift.item.words["fr"]).scan(/[a-z]+/).map { sound(it) }
      next false unless sounds.each_cons(name.size).include?(name)

      plain(text).match?(GIVING) || (words - ARTICLES).size == name.size
    end
  end

  def self.plain(text) = text.unicode_normalize(:nfd).gsub(/\p{M}/, "").downcase.gsub("œ", "oe")

  # Roughly how a French word sounds, for words that sound alike.
  def self.sound(word) = word.gsub(/eau|au/, "o").squeeze.sub(/(?<=..)e?s?\z/, "")

  private_class_method :plain, :sound

  # Food's a present: whoever it's held out to takes it.
  def food? = item.eat.present?

  def as_event = { "type" => "gift", "item" => item.key }

  # What whoever it's held out to is told; +wanted+: their quest takes it now.
  def scene(wanted:)
    thing = item.carried.fetch("dream")
    return "Right now the learner is holding out #{thing} to you, as you hoped: take it." if wanted
    return "The learner has just given you #{thing}, as a present. It's yours now: name it, be delighted, and thank them. Don't ask for anything else instead of it." if food?

    "The learner is holding out #{thing} to you. You can't take it now: thank them, and say simply that they should keep it, or what else you still need first."
  end
end
