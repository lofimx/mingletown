module Pali
  # Pali's models: each one's name, whether it's ground, whether it blocks
  # walking, what the action button does with it, which eras and regions it
  # belongs to (no anachronism within an era, and nothing out of its country;
  # India where no region is given), and its word in each language spoken
  # there; for a hall, its size; what the action button calls using it
  # (verb) and which way you face sitting on it (sit). Also the characters
  # players choose, and the items they carry. Shared with the client,
  # which draws each model from public/pali/assets/<key>.glb
  # (script/pali/build_models.ts builds them).
  module Catalogue
    FILE = Rails.root.join("app/frontend/pali/core/catalogue.json")
    ASSETS = Rails.root.join("public/pali/assets")
    UNDRAWN = %w[ block npc monster ].freeze

    Model = Data.define(:key, :name, :ground, :blocks, :use, :eras, :regions, :words, :hall, :verb, :sit) do
      def in?(era) = eras.include?(era.key)

      def from?(region) = regions.include?(region.key)

      def word(language, region = nil) = Catalogue.word(words, language, region)

      # Every language spoken where and when it's found.
      def languages
        regions.product(eras).flat_map { |region, era| Region.fetch(region).languages(Era.fetch(era)) }.uniq
      end

      # A building walked into: [w, d] cells round its anchor (before rot),
      # walls on its edge cells, a door in the middle of its front.
      def hall? = !hall.nil?

      # Drawn from a model file. Not "block" (the rest of a big building's
      # cells), "npc" (someone to talk to: drawn as their character) or "monster" (Pali::Monster).
      def drawn? = !UNDRAWN.include?(key)
    end

    # Something a player carries: its English name (and phrase, where "a
    # <name>" won't do: "two baguettes"), its model (and picture,
    # items/<key>.png), its word in each language, how an NPC sees it
    # carried in each era, whether it follows you (an animal on a rope),
    # what taking it is called (verb), and whether it's a quest item (only
    # taken while a quest wants it: Pali::Taking).
    # In the dream realm an item may be a weapon (weapon: a Framework::Weapons
    # kind, used in fights) or a spell (spell: true; its word casts it: Pali::Spells).
    # Something to eat (eat: "meal" or "snack": the train's, Pali::Galley) also has
    # its French name as it's served ("une pizza"); so do things people in the
    # dream realm ask for ("de la menthe"), as they're handed over. What the
    # witch's castle has to eat (castle) isn't on the train's menu.
    Item = Data.define(:key, :name, :phrase, :model, :words, :carried, :follows, :verb, :quest, :weapon, :spell, :eat, :serving, :castle) do
      def word(language, region = nil) = Catalogue.word(words, language, region)

      def carried_in(era) = carried.fetch(era.key)

      # Whether it's to be had in +era+ at all.
      def in?(era) = carried.key?(era.key)

      # Whether it can be held out to somebody (Pali::Gift): not magic words, nor weapons.
      def giveable? = !spell && !weapon

      # What you say as you hold it out, in French.
      def offer = "Voici #{serving || "quelque chose pour toi : #{words["fr"]}"} !"

      def picture = "items/#{key}.png"

      # For the client: what the bag and notes show.
      def as_wire = { key:, name:, phrase:, words:, model:, picture:, follows:, verb:, weapon:, spell: (true if spell), eat:, serving: }.compact
    end

    def self.models = load.fetch(:models)

    def self.model(key) = models[key.to_s]

    def self.characters = load.fetch(:characters)

    # What players carry (Pali::Player#bag), by key.
    def self.items = load.fetch(:items)

    def self.item(key) = items[key.to_s]

    # A word in +language+, as +region+ says it where that differs (words may
    # hold "fr-CA" or "fr-FR" beside "fr"; "ja-Hira" is the Japanese word's reading).
    def self.word(words, language, region = nil)
      (region && words[region.locale_of(language)]) || words[language.code]
    end

    def self.load
      changed = Rails.env.development? && FILE.mtime # there, an edited file is read again
      @load = nil if changed != @read_at
      @read_at = changed
      @load ||= begin
        json = JSON.parse(FILE.read)
        models = json.fetch("models").to_h do |key, m|
          [ key, Model.new(key: key, name: m.fetch("name"), ground: m["ground"] == true, blocks: m["blocks"] != false,
                           use: m["use"], eras: m.fetch("eras"), regions: m.fetch("regions", [ Region::DEFAULT ]), words: m.fetch("words", {}).freeze, hall: m["hall"]&.freeze,
                           verb: m["verb"], sit: m["sit"]) ]
        end
        items = json.fetch("items").to_h do |key, i|
          [ key, Item.new(key:, name: i.fetch("name"), phrase: i["phrase"], model: i.fetch("model"), words: i.fetch("words").freeze, carried: i.fetch("carried").freeze,
                          follows: i["follows"] == true, verb: i.fetch("verb", "take"), quest: i["quest"] == true,
                          weapon: i["weapon"], spell: i["spell"] == true, eat: i["eat"], serving: i["serving"], castle: i["castle"] == true) ]
        end
        { models: models.freeze, items: items.freeze, characters: json.fetch("characters").freeze }
      end
    end
  end
end
