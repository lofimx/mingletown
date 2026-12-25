module Pali
  # The characters players choose from (Catalogue), each in lay clothes of
  # its era (script/pali/models/characters.ts; never a monk's robes).
  module Character
    ALL = Catalogue.characters.keys.freeze

    def self.valid?(id) = ALL.include?(id)

    def self.label(id) = Catalogue.characters.fetch(id).fetch("name")

    # Its model and picture in an era: "<id>-<era>", under public/pali/assets/characters/.
    def self.model(id, era) = "#{id}-#{era.key}"
  end
end
