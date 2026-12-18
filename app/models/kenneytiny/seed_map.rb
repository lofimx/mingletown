module Kenneytiny
  # The world's own space (Kenney Tiny Town) and its hand-authored maps: Town
  # Square (home) and the Dungeon under it. Tile numbers are positions on the
  # Tiny Town and Tiny Dungeon sheets.
  module SeedMap
    HOME = "town-square".freeze
    TOWN_DOOR = [ 16, 9 ].freeze # the archway down to the Dungeon
    DUNGEON_DOOR = [ 7, 9 ].freeze # the door back up

    MAPS = {
      "town-square" => { name: "Town Square", video_mode: "explicit", capacity: nil },
      "dungeon" => { name: "Dungeon", video_mode: "proximity", capacity: nil }
    }.freeze

    # Creates the town and any seed map that doesn't exist yet. Never touches
    # existing maps: moderators edit them in the map editor, and this runs on
    # every deploy (bin/rails mingletown:seed). A soft-deleted seed map stays deleted.
    def self.seed!
      town = Space.find_or_create_by!(town: true) { it.assign_attributes(name: "Kenney Tiny Town", slug: "town", visibility: "public") }
      MAPS.each do |slug, attrs|
        town.maps.find_or_create_by!(slug: slug) { it.assign_attributes(**attrs, map_data: public_send(slug.underscore)) }
      end
      town.update!(home_map: town.maps.find_by(slug: HOME)) unless town.home_map
    end

    def self.town_square
      b = MapBuilder.new(width: 20, height: 14)
      b.fill_ground { |x, z| grass(x, z) }
      (1..18).each { |x| b.ground("town:25", x, 7) } # dirt paths crossing the square
      (1..12).each { |z| b.ground("town:25", 10, z) }

      b.border { |x, z| (x + z).even? ? "town:16" : "town:28" }
      b.block(2, 2, [ %w[town:52 town:53 town:54], %w[town:64 town:65 town:66], %w[town:84 town:85 town:84] ])
      b.block(13, 2, [ %w[town:48 town:49 town:50], %w[town:60 town:61 town:62], %w[town:88 town:89 town:88] ])
      b.block(2, 11, [ %w[town:80 town:81 town:81 town:81 town:82] ]) # a fence
      b.object("town:104", 7, 9) # the well
      b.object("town:5", 6, 2)
      b.object("town:15", 7, 11)
      b.object("town:27", 17, 4)
      b.object("town:16", 8, 3)
      b.object("town:107", 2, 9)
      b.object("town:106", 13, 11)
      b.object("town:83", 15, 9) # a signpost by the Dungeon's archway
      b.object("town:17", 3, 6, blocks: false)
      b.object("town:29", 17, 11, blocks: false)
      b.ground("town:2", 12, 5) # flowers are ground, not an object (they'd be drawn over people)

      b.portal(*TOWN_DOOR, to: "dungeon", label: "Dungeon", arrive: [ DUNGEON_DOOR[0], DUNGEON_DOOR[1] - 2 ], tile: "town:78")
      b.build(spawn: [ 10, 7 ])
    end

    def self.dungeon
      b = MapBuilder.new(width: 14, height: 10)
      b.fill_ground { |x, z| (x * 5 + z * 3) % 11 == 0 ? "dungeon:49" : "dungeon:48" }
      b.border { |_x, z| z.zero? ? "dungeon:14" : "dungeon:40" }
      b.object("dungeon:29", 3, 0) # banners on the back wall
      b.object("dungeon:29", 10, 0)
      b.block(8, 1, [ %w[dungeon:75 dungeon:75] ]) # bookshelves
      b.object("dungeon:63", 1, 1)
      b.object("dungeon:89", 12, 1) # a chest
      b.object("dungeon:72", 3, 4) # a table and its stools
      b.object("dungeon:73", 2, 4, blocks: false)
      b.object("dungeon:73", 4, 4, blocks: false)
      b.object("dungeon:74", 10, 5) # an anvil
      b.object("dungeon:65", 2, 7)
      b.object("dungeon:82", 1, 8)
      b.object("dungeon:82", 12, 8)

      b.portal(*DUNGEON_DOOR, to: "town-square", label: "Town Square", arrive: [ TOWN_DOOR[0], TOWN_DOOR[1] + 1 ], tile: "dungeon:45")
      b.build(spawn: [ 7, 5 ])
    end

    # Plain grass, with tufts and flowers scattered (the same way every time).
    def self.grass(x, z)
      case (x * 7 + z * 13) % 17
      when 0 then "town:1"
      when 5 then "town:2"
      else "town:0"
      end
    end
  end
end
