module Kenneytiny
  # What a new Kenney Tiny space starts with. Each template is a list of maps
  # (the first is the home map); portals only lead to maps in the same template.
  module SpaceTemplate
    Template = Data.define(:key, :name, :description, :maps)
    MapSpec = Data.define(:slug, :name, :video_mode, :capacity, :map_data)

    def self.all
      [
        Template.new(key: "town", name: "Town",
          description: "A copy of Kenney Tiny Town: Town Square, with cottages and a well, and the Dungeon under it.",
          maps: [
            MapSpec.new(slug: "town-square", name: "Town Square", video_mode: "explicit", capacity: nil, map_data: SeedMap.town_square),
            MapSpec.new(slug: "dungeon", name: "Dungeon", video_mode: "proximity", capacity: nil, map_data: SeedMap.dungeon)
          ]),
        Template.new(key: "farm", name: "Farm",
          description: "A farmyard with a barn, fields and animals, where everyone nearby can talk.",
          maps: [ MapSpec.new(slug: "farm", name: "Farm", video_mode: "proximity", capacity: nil, map_data: farm) ]),
        Template.new(key: "empty", name: "Empty",
          description: "One plain field of grass to build on in the map editor.",
          maps: [ MapSpec.new(slug: "main", name: "Main", video_mode: "proximity", capacity: nil, map_data: empty) ])
      ]
    end

    def self.find(key) = all.find { it.key == key }

    def self.farm
      b = MapBuilder.new(width: 16, height: 12)
      b.fill_ground { |x, z| SeedMap.grass(x, z) }
      b.border { |x, z| (x + z).even? ? "town:16" : "farm:27" }
      b.block(2, 1, [ %w[farm:90 farm:91 farm:92], %w[farm:102 farm:103 farm:104], %w[farm:114 farm:115 farm:116], %w[farm:126 farm:127 farm:128] ]) # the barn
      b.object("farm:96", 5, 3)
      b.object("farm:97", 5, 4)
      b.block(11, 1, [ %w[town:52 town:67 town:54], %w[town:64 town:65 town:66], %w[town:72 town:87 town:75] ]) # the farmhouse
      [ 7, 9 ].each do |x| # two fields of crops
        [ %w[farm:0 farm:1], %w[farm:12 farm:13], %w[farm:24 farm:25], %w[farm:36 farm:37] ].each_with_index do |row, dz|
          row.each_with_index { |tile, dx| b.ground(tile, x + dx, 4 + dz) }
        end
      end
      (4..7).each { |z| b.object(z.even? ? "farm:8" : "farm:32", 7, z, blocks: false) }
      (4..7).each { |z| b.object(z.even? ? "farm:20" : "farm:44", 10, z, blocks: false) }
      b.block(2, 9, [ %w[town:80 town:81 town:81 town:81 town:82] ]) # the paddock fence
      b.object("farm:120", 2, 7)
      b.object("farm:121", 4, 7)
      b.object("farm:122", 12, 8)
      b.object("farm:83", 14, 5, blocks: false)
      b.object("town:104", 13, 6) # the well
      b.object("farm:84", 12, 6, blocks: false)
      b.build(spawn: [ 8, 9 ])
    end

    def self.empty
      b = MapBuilder.new(width: 12, height: 10)
      b.fill_ground("town:0")
      b.build(spawn: [ 6, 5 ])
    end
  end
end
