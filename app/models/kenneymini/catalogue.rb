module Kenneymini
  # The map editor's palette: every placeable model, whether it's a floor tile
  # or an object, and whether an object blocks walking by default. Generated
  # by script/kenneymini/catalogue.rb, then hand-reviewed.
  module Catalogue
    Entry = Data.define(:pack, :model, :label, :kind, :blocks) do
      def key = "#{pack}/#{model}"
      def floor? = kind == "floor"
    end

    def self.all = @all ||= YAML.load_file(Rails.root.join("app/models/kenneymini/catalogue.yml")).map { Entry.new(**it.symbolize_keys) }.freeze

    def self.entry(pack, model) = index[[ pack, model ].join("/")]

    def self.floor?(pack, model) = entry(pack, model)&.floor? || false

    def self.object?(pack, model) = entry(pack, model)&.floor? == false

    def self.as_json = all.map(&:to_h)

    def self.index = @index ||= all.index_by(&:key).freeze
  end
end
