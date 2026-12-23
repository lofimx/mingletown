module Doom
  # The world's own space (the Doom Office) and its maps, from office.wad
  # (OfficeWad): the Lobby (home), the Open Plan and the Boardroom, with
  # their signs, Robin's words at reception, and lifts between them. The
  # Office template (SpaceTemplate) starts with the same maps.
  module SeedMap
    HOME = "lobby".freeze

    MAPS = {
      "lobby" => { name: "Lobby", lump: "MAP01", video_mode: "explicit", capacity: nil },
      "open-plan" => { name: "Open Plan", lump: "MAP02", video_mode: "proximity", capacity: nil },
      "boardroom" => { name: "Boardroom", lump: "MAP03", video_mode: "room", capacity: nil }
    }.freeze

    # The lobby's lifts, west to east, and where each goes.
    LOBBY_LIFTS = %w[ open-plan boardroom ].freeze

    WORDS = {
      "lobby" => {
        OfficeWad::Thing::SIGN => "Welcome to the Doom Office!\n\nWalk with the arrow keys (or W A S D, if you turn them on in Settings) " \
                                  "and turn with the mouse or the left and right keys. Press Space to use things: open doors and " \
                                  "drawers, read notices, buy supplies.\n\nClick someone to call them.",
        OfficeWad::Thing::ROBIN => "Hi, I'm Robin, at reception. The lift on the left goes up to the Open Plan, and the one on the " \
                                   "right to the Boardroom. The clerk by the east wall sells supplies."
      },
      "open-plan" => {
        OfficeWad::Thing::SIGN => "Kitchen rules\n\n1. Label your lunch.\n2. Whoever empties the coffee pot makes the next one.\n" \
                                  "3. Foam darts stay out of the kitchen."
      }
    }.freeze

    # Creates the office and any of its maps that don't exist yet. Never
    # touches existing maps (moderators change them on the maps page; this
    # runs on every deploy). A soft-deleted map stays deleted. Every space's
    # copy of office.wad is brought up to date with the committed file.
    def self.seed!
      town = Space.find_or_create_by!(town: true) { it.assign_attributes(name: "Doom Office", slug: "town", visibility: "public") }
      wad = town.wads.find_by(name: "Office") || Wad.office(town).tap(&:save!)
      MAPS.each do |slug, attrs|
        town.maps.find_or_create_by!(slug: slug) { it.assign_attributes(**attrs.except(:lump), map_data: map_data(slug, wad_id: wad.id)) }
      end
      town.update!(home_map: town.maps.find_by(slug: HOME)) unless town.home_map
      Wad.refresh_offices!
    end

    # A seed map's map_data, pointing at +wad_id+.
    def self.map_data(slug, wad_id:)
      lump = MAPS.fetch(slug)[:lump]
      data = MapSummary.call(level(lump), wad_id:, lump:)
      words = WORDS.fetch(slug, {})
      data["objects"] = data["objects"].map { |o| words[o["type"]] ? o.merge("sign" => { "text" => words[o["type"]], "dynamic" => false }) : o }
      data["portals"] = portals(slug, data)
      data
    end

    # The office's map +lump+, from office.wad.
    def self.level(lump) = Level.parse(office.map_lumps(lump))

    def self.office = @office ||= WadFile.parse(File.binread(Wad::OFFICE))

    # The lobby's lifts lead to the other maps; theirs lead back to the
    # lobby, arriving in front of the lift they came from.
    def self.portals(slug, data)
      if slug == HOME
        data["exits"].sort_by { it["x"] }.zip(LOBBY_LIFTS).map do |exit, to|
          exit.slice("line", "x", "z").merge("to" => to, "label" => MAPS.fetch(to)[:name], "arrive" => lift_arrival(to))
        end
      else
        lobby_lift = lobby_exits.sort_by { it["x"] }[LOBBY_LIFTS.index(slug)]
        data["exits"].map { it.slice("line", "x", "z").merge("to" => HOME, "label" => MAPS.fetch(HOME)[:name], "arrive" => lobby_lift["arrive"]) }
      end
    end

    def self.lift_arrival(slug) = MapSummary.call(level(MAPS.fetch(slug)[:lump]), wad_id: nil, lump: "").fetch("exits").first.fetch("arrive")

    def self.lobby_exits = MapSummary.call(level(MAPS.fetch(HOME)[:lump]), wad_id: nil, lump: "").fetch("exits")
    private_class_method :portals, :lift_arrival, :lobby_exits
  end
end
