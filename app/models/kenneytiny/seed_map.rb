module Kenneytiny
  # The world's own space (Kenney Tiny Town) and its hand-authored maps: Town
  # Square (home), the Dungeon under it, and the insides of its two houses:
  # the Shop (weapons for coins, at the anvil) and the Cottage. Tile numbers
  # are positions on the Tiny Town and Tiny Dungeon sheets.
  module SeedMap
    HOME = "town-square".freeze
    TOWN_DOOR = [ 16, 9 ].freeze # the archway down to the Dungeon
    DUNGEON_DOOR = [ 7, 9 ].freeze # the door back up
    SHOP_DOOR = [ 6, 8 ].freeze # the Shop's door out
    COTTAGE_DOOR = [ 5, 7 ].freeze # the Cottage's door out

    # The houses' doors in Town Square, and where each leads.
    HOUSE_DOORS = [
      { at: [ 14, 4 ], tile: "town:89", to: "shop", label: "Shop", arrive: [ SHOP_DOOR[0], SHOP_DOOR[1] - 2 ] }, # the stone house
      { at: [ 3, 4 ], tile: "town:85", to: "cottage", label: "Cottage", arrive: [ COTTAGE_DOOR[0], COTTAGE_DOOR[1] - 2 ] } # the wooden house
    ].freeze

    MAPS = {
      "town-square" => { name: "Town Square", video_mode: "explicit", capacity: nil },
      "dungeon" => { name: "Dungeon", video_mode: "proximity", capacity: nil },
      "shop" => { name: "Shop", video_mode: "proximity", capacity: nil },
      "cottage" => { name: "Cottage", video_mode: "proximity", capacity: nil }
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

    # Opens the houses' doors in an existing Town Square (+map_data+, which
    # this doesn't change): each door stops blocking and becomes a portal,
    # unless that cell has a portal already. For the one-time migration that
    # added the houses (seeds never touch existing maps).
    def self.with_house_doors(map_data)
      data = map_data.deep_dup
      portals = data["portals"] ||= []
      HOUSE_DOORS.each do |door|
        x, z = door[:at]
        next if portals.any? { it["x"] == x && it["z"] == z }

        data["objects"].each { it["blocks"] = false if it["x"] == x && it["z"] == z }
        portals << { "x" => x, "z" => z, "to" => door[:to], "label" => door[:label], "arrive" => { "x" => door[:arrive][0], "z" => door[:arrive][1] } }
      end
      data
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
      HOUSE_DOORS.each { b.portal(*it[:at], to: it[:to], label: it[:label], arrive: it[:arrive], tile: it[:tile]) }
      b.build(spawn: [ 10, 7 ])
    end

    # Inside the stone house: a smithy, where the anvil sells weapons.
    BARREL = "town:130"
    SHOPKEEPER = [ 6, 1 ].freeze
    # Tiles the first Shop and Cottage used: an anvil for the shop (6, 3), and
    # mine track for barrels (the catalogue named them wrongly).
    OLD_ANVIL = { "tile" => "dungeon:74", "x" => 6, "z" => 3 }.freeze
    TRACK_BARRELS = %w[ dungeon:67 dungeon:68 ].freeze

    # An existing Shop or Cottage, brought up to date (pure, idempotent): a
    # Shop still selling at the old anvil becomes today's Shop; mine track
    # standing in for barrels becomes barrels. Anything a moderator rebuilt
    # is left alone.
    def self.refit(slug, map_data)
      if slug == "shop" && map_data["objects"].any? { it.slice("tile", "x", "z") == OLD_ANVIL }
        shop
      else
        map_data.merge("objects" => map_data["objects"].map { TRACK_BARRELS.include?(it["tile"]) ? it.merge("tile" => BARREL) : it })
      end
    end

    def self.shop
      b = MapBuilder.new(width: 12, height: 9)
      b.fill_ground("town:109") # castle floor
      b.border { |_x, z| z.zero? ? "dungeon:14" : "dungeon:40" }
      b.object("dungeon:29", 3, 0) # banners on the back wall
      b.object("dungeon:29", 8, 0)
      # The blacksmith, the shop, behind its counter and between shelves: served from (6, 3), across the counter.
      b.object("dungeon:86", *SHOPKEEPER)
      b.block(5, 2, [ %w[dungeon:72 dungeon:72 dungeon:72] ]) # the counter
      [ 4, 5, 7, 8 ].each { b.object("dungeon:75", it, 1) } # shelves
      b.object("dungeon:63", 1, 1) # a bookshelf
      b.object("dungeon:72", 9, 4) # a table and its stools
      b.object("dungeon:73", 8, 4, blocks: false)
      b.object("dungeon:73", 10, 4, blocks: false)
      [ [ 10, 1 ], [ 1, 7 ], [ 10, 7 ] ].each { |x, z| b.object(BARREL, x, z) }

      b.portal(*SHOP_DOOR, to: "town-square", label: "Town Square", arrive: [ 14, 5 ], tile: "dungeon:45")
      b.build(spawn: [ SHOP_DOOR[0], SHOP_DOOR[1] - 2 ])
    end

    # Inside the wooden house: somewhere to sit.
    def self.cottage
      b = MapBuilder.new(width: 10, height: 8)
      b.fill_ground { |x, z| (x * 3 + z * 5) % 7 == 0 ? "dungeon:49" : "dungeon:48" }
      b.border { |_x, z| z.zero? ? "dungeon:14" : "dungeon:40" }
      b.object("dungeon:63", 1, 1) # bookshelves
      b.object("dungeon:63", 2, 1)
      b.object("dungeon:90", 8, 1) # a chest
      b.object("dungeon:72", 6, 3) # a table and its stools
      b.object("dungeon:73", 5, 3, blocks: false)
      b.object("dungeon:73", 7, 3, blocks: false)
      b.object("dungeon:66", 3, 4, blocks: false) # a rug
      b.object(BARREL, 1, 6)
      b.object("town:107", 8, 6) # a sack

      b.portal(*COTTAGE_DOOR, to: "town-square", label: "Town Square", arrive: [ 3, 5 ], tile: "dungeon:45")
      b.build(spawn: [ COTTAGE_DOOR[0], COTTAGE_DOOR[1] - 2 ])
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
