module Pali
  # Pali's models: each one's name, whether it's ground, whether it blocks
  # walking, what the action button does with it, which eras it belongs to
  # (no anachronism within an era), and its word in each of its eras'
  # languages; for a hall, its size; what the action button calls using it
  # (verb) and which way you face sitting on it (sit). Also the characters
  # players choose, and the items they carry. Shared with the client,
  # which draws each model from public/pali/assets/<key>.glb
  # (script/pali/build_models.ts builds them).
  module Catalogue
    FILE = Rails.root.join("app/frontend/pali/core/catalogue.json")
    ASSETS = Rails.root.join("public/pali/assets")
    UNDRAWN = %w[ block npc ].freeze

    Model = Data.define(:key, :name, :ground, :blocks, :use, :eras, :words, :hall, :verb, :sit) do
      def in?(era) = eras.include?(era.key)

      # A building walked into: [w, d] cells round its anchor (before rot),
      # walls on its edge cells, a door in the middle of its front.
      def hall? = !hall.nil?

      # Drawn from a model file. Not "block" (the rest of a big building's
      # cells) or "npc" (someone to talk to: drawn as their character).
      def drawn? = !UNDRAWN.include?(key)
    end

    # Something a player carries: its English name, its model (and picture,
    # items/<key>.png), its word in each language, how an NPC sees it
    # carried in each era, whether it follows you (an animal on a rope),
    # what taking it is called (verb), and whether it's a quest item (only
    # taken while a quest wants it: Pali::Taking).
    Item = Data.define(:key, :name, :model, :words, :carried, :follows, :verb, :quest) do
      def word(language) = words[language.code]

      def carried_in(era) = carried.fetch(era.key)

      def picture = "items/#{key}.png"

      # For the client: what the bag and notes show.
      def as_wire = { key:, name:, words:, model:, picture:, follows:, verb: }
    end

    def self.models = load.fetch(:models)

    def self.model(key) = models[key.to_s]

    def self.characters = load.fetch(:characters)

    # What players carry (Pali::Player#bag), by key.
    def self.items = load.fetch(:items)

    def self.item(key) = items[key.to_s]

    def self.load
      @load = nil if Rails.env.development?
      @load ||= begin
        json = JSON.parse(FILE.read)
        models = json.fetch("models").to_h do |key, m|
          [ key, Model.new(key: key, name: m.fetch("name"), ground: m["ground"] == true, blocks: m["blocks"] != false,
                           use: m["use"], eras: m.fetch("eras"), words: m.fetch("words", {}).freeze, hall: m["hall"]&.freeze,
                           verb: m["verb"], sit: m["sit"]) ]
        end
        items = json.fetch("items").to_h do |key, i|
          [ key, Item.new(key:, name: i.fetch("name"), model: i.fetch("model"), words: i.fetch("words").freeze, carried: i.fetch("carried").freeze,
                          follows: i["follows"] == true, verb: i.fetch("verb", "take"), quest: i["quest"] == true) ]
        end
        { models: models.freeze, items: items.freeze, characters: json.fetch("characters").freeze }
      end
    end
  end
end
