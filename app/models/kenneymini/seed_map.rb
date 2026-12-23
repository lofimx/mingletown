module Kenneymini
  # The world's own space (Kenney Mini Town) and its hand-authored maps: the
  # Plaza (home), the Meeting Room, the Shop in the Plaza's tent (weapons
  # for coins, from the shopkeeper), and the Welcome room, where new names
  # start (Kenneymini::Landing) with a sign and Security to talk to.
  module SeedMap
    PLAZA_PORTAL = [ 10, 12 ].freeze
    MEETING_ROOM_PORTAL = [ 5, 8 ].freeze
    TENT = [ 17, 11 ].freeze # the Plaza's tent: the way into the Shop
    SHOP_PORTAL = [ 4, 7 ].freeze # the Shop's way out
    TENT_PORTAL = { "x" => TENT[0], "z" => TENT[1], "to" => "shop", "label" => "Shop", "arrive" => { "x" => SHOP_PORTAL[0], "z" => SHOP_PORTAL[1] - 2 } }.freeze
    WELCOME_DOOR = [ 5, 12 ].freeze # the Plaza's way into the Welcome room
    WELCOME_PORTAL = [ 14, 8 ].freeze # the Welcome room's way out, at its far end
    WELCOME_SPAWN = [ 2, 2 ].freeze

    MAPS = {
      "plaza" => { name: "Plaza", video_mode: "explicit", capacity: nil },
      "meeting-room" => { name: "Meeting Room", video_mode: "room", capacity: 6 },
      "shop" => { name: "Shop", video_mode: "proximity", capacity: nil },
      # Click-to-call: Security is talked to by clicking, never by walking near (Steven, 2026-12-22).
      "welcome" => { name: "Welcome", video_mode: "explicit", capacity: nil }
    }.freeze

    # Only the world's own town has these (the Office template copies the rest).
    TOWN_ONLY = %w[ welcome ].freeze

    # A seed map as the town has it: its Plaza has the door to the Welcome room.
    def self.town_map(slug) = slug == "plaza" ? with_welcome_door(plaza) : public_send(slug.underscore)

    # Creates any seed map that doesn't exist yet. Never touches existing maps:
    # moderators edit them in the map editor, and seeds run on every deploy.
    # (A soft-deleted seed map stays deleted.)
    def self.seed!
      town = Space.find_or_create_by!(town: true) { it.assign_attributes(name: "Kenney Mini Town", slug: "town", visibility: "public") }
      MAPS.each do |slug, attrs|
        town.maps.find_or_create_by!(slug: slug) do |map|
          map.assign_attributes(**attrs, map_data: town_map(slug))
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

    # Adds the Plaza's door to the Welcome room (pure, idempotent), unless
    # there's a portal to it already or anything on that cell: for the town's
    # Plaza (town_map), and the one-time migration that added the Welcome room.
    def self.with_welcome_door(map_data)
      data = map_data.deep_dup
      x, z = WELCOME_DOOR
      taken = data["portals"].any? { it["to"] == "welcome" || it.values_at("x", "z") == [ x, z ] } ||
        data["objects"].any? { it.values_at("x", "z") == [ x, z ] }
      return data if taken

      b = MapBuilder.new(width: 1, height: 1)
      welcome_door(b)
      built = b.build(spawn: [ 0, 0 ])
      data["objects"] += built["objects"]
      data["portals"] += built["portals"]
      data
    end

    def self.welcome_door(b) = b.portal(*WELCOME_DOOR, to: "welcome", label: "Welcome", arrive: [ WELCOME_PORTAL[0], WELCOME_PORTAL[1] - 1 ])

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

    WELCOME_SIGN = <<~TEXT.strip
      Welcome to Mingle Town! You're in Kenney Mini, one of its worlds. Each world has spaces: rooms people make for friends, teams and events.

      Change worlds or find a space at any time from the menu (top right), or with the link below. To go straight to the Plaza, walk through the door at the far end.
    TEXT

    SECURITY_WORDS = <<~TEXT.strip
      Hello! I'm Security. I'm not a real person, but most characters you meet here are. Click one, walk up to them, or share a room with them, and you'll see and hear each other on video.

      This is what a call looks like. Press Leave call when you're done.
    TEXT

    # Where new names start: a long room with a sign by the spawn, Security a
    # few steps on, and the way to the Plaza at the far end.
    def self.welcome
      b = MapBuilder.new(width: 16, height: 9)
      b.room(x: 0..15, z: 0..8, pack: "shop", floor: "floor-wood", door_x: WELCOME_PORTAL[0])

      b.object("dungeon", "banner", WELCOME_SPAWN[0], WELCOME_SPAWN[1] - 1, blocks: false,
        sign: { "text" => WELCOME_SIGN, "dynamic" => false, "link" => { "label" => "Choose a world", "path" => "/worlds" } })
      b.object("characters", Character::SECURITY, 5, 1, sign: { "text" => SECURITY_WORDS })

      [ 8, 11 ].each { b.object("forest", "plant", it, 1, blocks: false) }
      [ 4, 8 ].each { b.object("skate", "bench", it, 7) }
      b.object("shop", "display-flowers", 14, 1)
      b.object("shop", "display-flowers", 1, 7)

      b.portal(*WELCOME_PORTAL, to: "plaza", label: "Plaza", arrive: [ WELCOME_DOOR[0], WELCOME_DOOR[1] - 1 ])
      b.build(spawn: WELCOME_SPAWN)
    end
  end
end
