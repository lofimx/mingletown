module Kenneymini
  # What a new space starts with. Each template is a list of maps (the first is
  # the home map); portals only lead to maps in the same template.
  module SpaceTemplate
    Template = Data.define(:key, :name, :description, :maps)
    MapSpec = Data.define(:slug, :name, :video_mode, :capacity, :map_data)

    def self.all
      [
        Template.new(key: "office", name: "Office",
          description: "A copy of Kenney Mini Town: Plaza, with shops and an arcade, and a Meeting Room for calls.",
          maps: [
            MapSpec.new(slug: "plaza", name: "Plaza", video_mode: "explicit", capacity: nil, map_data: SeedMap.plaza),
            MapSpec.new(slug: "meeting-room", name: "Meeting Room", video_mode: "room", capacity: 6, map_data: SeedMap.meeting_room)
          ]),
        Template.new(key: "chatroom", name: "Chatroom",
          description: "One cosy room where everyone nearby can talk.",
          maps: [ MapSpec.new(slug: "lounge", name: "Lounge", video_mode: "proximity", capacity: nil, map_data: lounge) ]),
        Template.new(key: "empty", name: "Empty",
          description: "One plain floor to build on in the map editor.",
          maps: [ MapSpec.new(slug: "main", name: "Main", video_mode: "proximity", capacity: nil, map_data: empty) ])
      ]
    end

    def self.find(key) = all.find { it.key == key }

    def self.lounge
      b = MapBuilder.new(width: 10, height: 8)
      b.room(x: 0..9, z: 0..7, pack: "shop", floor: "floor-wood", door_x: nil)
      (3..6).each { |x| b.object("dungeon", "table", x, 3) }
      (3..6).each { |x| b.object("dungeon", "chair", x, 2, blocks: false) }
      (3..6).each { |x| b.object("dungeon", "chair", x, 4, rot: 2, blocks: false) }
      b.object("forest", "plant", 1, 1, blocks: false)
      b.object("forest", "plant", 8, 1, blocks: false)
      b.object("skate", "bench", 2, 6)
      b.object("skate", "bench", 7, 6)
      b.build(spawn: [ 5, 5 ])
    end

    def self.empty
      b = MapBuilder.new(width: 12, height: 10)
      b.fill_ground("skate", "floor-concrete")
      b.build(spawn: [ 6, 5 ])
    end
  end
end
