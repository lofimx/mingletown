# What's read in Capharnaüm's bookshops (library.yml): passages to read aloud
# to a crowd (Pali::Recital), and a story to read and then draw
# (Pali::Drawing). A map with somewhere to read either sends it along. Pure.
module Pali::Library
  FILE = Rails.root.join("app/models/pali/library.yml")

  Passage = Data.define(:id, :title, :author, :level, :text, :english, :tone) do
    def as_wire = to_h
  end

  Story = Data.define(:id, :title, :author, :pages, :question, :question_english, :about) do
    def as_wire = to_h.except(:about)
  end

  module_function

  def passages = load.first

  def passage(id) = passages.find { it.id == id.to_s }

  def story = load.last

  # What can be read on +map+, for the client.
  def on(map)
    uses = map.map_data.fetch("objects", []).filter_map { Pali::Catalogue.model(it["model"])&.use }
    { passages: (passages.map(&:as_wire) if uses.include?("recital")), story: (story.as_wire if (uses & %w[ story draw ]).any?) }.compact
  end

  def load
    @load ||= YAML.load_file(FILE, symbolize_names: true).then do |data|
      [ data.fetch(:passages).map { Passage.new(**it) }.freeze, Story.new(**data.fetch(:story)) ]
    end
  end
end
