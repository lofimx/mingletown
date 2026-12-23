module Doom
  # What a new Doom space starts with: maps from office.wad, which
  # SpaceBuilder gives the space as its first WAD.
  module SpaceTemplate
    Template = Data.define(:key, :name, :description, :maps)
    MapSpec = Data.define(:slug, :name, :video_mode, :capacity, :map_data)

    def self.all
      [
        Template.new(key: "office", name: "Office",
          description: "A copy of the Doom Office: a Lobby with reception and a supply store, an Open Plan with a kitchen, and a Boardroom.",
          maps: SeedMap::MAPS.map { |slug, attrs| MapSpec.new(slug:, **attrs.except(:lump), map_data: SeedMap.map_data(slug, wad_id: nil)) }),
        Template.new(key: "empty", name: "Empty",
          description: "One empty room. Upload your own WADs to add maps.",
          maps: [ MapSpec.new(slug: "main", name: "Main", video_mode: "proximity", capacity: nil,
            map_data: MapSummary.call(SeedMap.level("MAP04"), wad_id: nil, lump: "MAP04")) ])
      ]
    end

    def self.find(key) = all.find { it.key == key }
  end
end
