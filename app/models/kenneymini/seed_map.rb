module Kenneymini
  # The world's own space (Kenney Mini Town) and its hand-authored maps: the
  # Plaza (home), the Meeting Room, and the Shop in the Plaza's tent (weapons
  # for coins, at the cash register).
  module SeedMap
    PLAZA_PORTAL = [ 10, 12 ].freeze
    MEETING_ROOM_PORTAL = [ 5, 8 ].freeze
    TENT = [ 17, 11 ].freeze # the Plaza's tent: the way into the Shop
    SHOP_PORTAL = [ 4, 7 ].freeze # the Shop's way out
    TENT_PORTAL = { "x" => TENT[0], "z" => TENT[1], "to" => "shop", "label" => "Shop", "arrive" => { "x" => SHOP_PORTAL[0], "z" => SHOP_PORTAL[1] - 2 } }.freeze

    MAPS = {
      "plaza" => { name: "Plaza", video_mode: "explicit", capacity: nil },
      "meeting-room" => { name: "Meeting Room", video_mode: "room", capacity: 6 },
      "shop" => { name: "Shop", video_mode: "proximity", capacity: nil }
    }.freeze

    # Creates any seed map that doesn't exist yet. Never touches existing maps:
    # moderators edit them in the map editor, and seeds run on every deploy.
    # (A soft-deleted seed map stays deleted.)
    def self.seed!
      town = Space.find_or_create_by!(town: true) { it.assign_attributes(name: "Kenney Mini Town", slug: "town", visibility: "public") }
      MAPS.each do |slug, attrs|
        town.maps.find_or_create_by!(slug: slug) do |map|
          map.assign_attributes(**attrs, map_data: public_send(slug.underscore))
        end
      end
      town.update!(home_map: town.maps.find_by(slug: "plaza")) unless town.home_map
    end

    # Opens the tent in an existing Plaza (+map_data+, which this doesn't
    # change): it stops blocking and becomes the portal to the Shop, unless
    # that cell has a portal already. For the one-time migration that added
    # the Shop (seeds never touch existing maps).
    def self.with_shop_tent(map_data)
      data = map_data.deep_dup
      portals = data["portals"] ||= []
      return data if portals.any? { it["x"] == TENT[0] && it["z"] == TENT[1] }

      data["objects"].each { it["blocks"] = false if it["x"] == TENT[0] && it["z"] == TENT[1] }
      portals << TENT_PORTAL.deep_dup
      data
    end

    def self.plaza
      b = MapBuilder.new(width: 20, height: 14)
      b.fill_ground("skate", "floor-concrete")
      b.room(x: 2..8, z: 2..6, pack: "shop", floor: "floor-wood", door_x: 5)
      b.room(x: 11..17, z: 2..6, pack: "arcade", floor: "floor", door_x: 14)

      b.object("shop", "display-fruit", 3, 3)
      b.object("shop", "display-bread", 4, 3)
      b.object("shop", "shelf-boxes", 7, 3, rot: 3)
      b.object("shop", "cash-register", 7, 5, rot: 3)
      b.object("shop", "display-flowers", 3, 5)

      b.object("arcade", "arcade-machine", 12, 3)
      b.object("arcade", "arcade-machine", 13, 3)
      b.object("arcade", "pinball", 16, 3)
      b.object("arcade", "claw-machine", 16, 5, rot: 3)
      b.object("arcade", "vending-machine", 12, 5, rot: 1)

      20.times do |x|
        b.object("forest", "tree", x, 0)
        b.object("forest", x.even? ? "tree-high" : "tree", x, 13)
      end
      (1...13).each do |z|
        b.object("forest", "tree", 0, z)
        b.object("forest", "tree", 19, z)
      end

      b.object("skate", "bench", 4, 10)
      b.object("skate", "bench", 15, 10)
      b.object("forest", "plant", 7, 9, blocks: false)
      b.object("forest", "plant", 12, 9, blocks: false)
      b.object("dungeon", "barrel", 2, 11)
      b.portal(*PLAZA_PORTAL, to: "meeting-room", label: "Meeting Room", arrive: [ 5, 6 ])
      b.portal(*TENT, to: "shop", label: "Shop", arrive: [ SHOP_PORTAL[0], SHOP_PORTAL[1] - 2 ], pack: "forest", model: "tent", rot: 3)
      b.build(spawn: [ 9, 9 ])
    end

    def self.meeting_room
      b = MapBuilder.new(width: 11, height: 9)
      b.room(x: 0..10, z: 0..8, pack: "dungeon", floor: "floor", door_x: MEETING_ROOM_PORTAL[0])
      [ [ 3, 2 ], [ 7, 2 ], [ 2, 5 ], [ 8, 5 ] ].each { |x, z| b.ground("dungeon", "floor-detail", x, z) }

      (3..7).each { |x| b.object("dungeon", "table", x, 3) }
      (3..7).each { |x| b.object("dungeon", "chair", x, 2, blocks: false) }
      (3..7).each { |x| b.object("dungeon", "chair", x, 4, rot: 2, blocks: false) }
      b.object("dungeon", "banner", 3, 1)
      b.object("dungeon", "banner", 7, 1)
      b.object("dungeon", "barrel", 1, 7)
      b.object("dungeon", "pot", 9, 7)

      b.portal(*MEETING_ROOM_PORTAL, to: "plaza", label: "Plaza", arrive: [ 10, 11 ])
      b.build(spawn: [ 5, 6 ])
    end

    # Inside the tent: an armoury, where the cash register sells weapons.
    SHOPKEEPER = [ 4, 1 ].freeze

    # An existing Shop, brought up to date (pure, idempotent): one still
    # selling at its cash register (4, 2), with no shopkeeper, becomes
    # today's Shop. Anything a moderator rebuilt is left alone.
    def self.refit(slug, map_data)
      objects = map_data["objects"]
      old = slug == "shop" && objects.none? { it["model"] == "character-employee" } &&
        objects.any? { it["model"] == "cash-register" && it.values_at("x", "z") == [ 4, 2 ] }
      old ? shop : map_data
    end

    def self.shop
      b = MapBuilder.new(width: 9, height: 8)
      b.room(x: 0..8, z: 0..7, pack: "arena", floor: "floor", door_x: SHOP_PORTAL[0])
      [ [ 2, 4 ], [ 6, 4 ] ].each { |x, z| b.ground("arena", "floor-detail", x, z) }

      # The shopkeeper, the shop, behind a counter and between shelves: served from (4, 3), across the counter.
      b.object("shop", "character-employee", *SHOPKEEPER)
      b.object("dungeon", "table", 3, 2) # the counter
      b.object("shop", "cash-register", 4, 2)
      b.object("dungeon", "table", 5, 2)
      [ 2, 3, 5, 6 ].each { b.object("shop", "shelf-boxes", it, 1) }
      b.object("dungeon", "shield-round", 1, 1)
      b.object("dungeon", "shield-rectangle", 7, 1)
      b.object("arena", "trophy", 1, 4)
      b.object("arena", "statue", 7, 4)
      b.object("dungeon", "barrel", 1, 6)
      b.object("dungeon", "barrel", 7, 6)

      b.portal(*SHOP_PORTAL, to: "plaza", label: "Plaza", arrive: [ TENT[0] - 1, TENT[1] ])
      b.build(spawn: [ SHOP_PORTAL[0], SHOP_PORTAL[1] - 2 ])
    end
  end
end
