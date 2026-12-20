module Kenneytiny
  # The map editor's palette: every tile on every Tiny sheet, which ones are
  # ground (the floor layer), which objects let you walk over them, which are
  # drawn under or over people, their names, and multi-tile stamps.
  # Hand-written in catalogue.yml.
  module Catalogue
    # How an object is drawn: with the ground under people, standing on its
    # row in depth order with people, or over people.
    LAYERS = %w[ flat standing overhead ].freeze

    Pack = Data.define(:key, :name, :columns, :ground, :walkable, :flat, :overhead, :uses, :opens, :weapons, :names)
    Stamp = Data.define(:id, :pack, :name, :layer, :rows) do
      # Every tile the stamp places.
      def refs = rows.flatten.compact
    end

    def self.packs = load[:packs]

    def self.stamps = load[:stamps]

    def self.pack(key) = packs.find { it.key == key }

    def self.name(ref)
      tile = Tile.parse(ref)
      pack(tile.pack).names[tile.index] || "#{pack(tile.pack).name} tile #{tile.index}"
    end

    def self.ground?(ref) = Tile.parse(ref).then { pack(it.pack).ground.include?(it.index) }

    # Whether an object of this tile blocks walking by default.
    def self.blocks?(ref) = Tile.parse(ref).then { !pack(it.pack).walkable.include?(it.index) }

    # The layer an object of this tile is drawn on by default (see LAYERS).
    def self.layer(ref)
      tile = Tile.parse(ref)
      p = pack(tile.pack)
      if p.overhead.include?(tile.index) then "overhead"
      elsif p.flat.include?(tile.index) || p.ground.include?(tile.index) then "flat"
      else "standing"
      end
    end

    # What the action button does with an object of this tile: a container
    # kind (Framework::Treasure::KINDS), "sign", "weapon" (one to take), or nil.
    def self.use(ref) = Tile.parse(ref).then { |t| pack(t.pack).uses[t.index] || ("weapon" if pack(t.pack).weapons[t.index]) }

    # The weapon kind (Framework::Weapons) a tile is, or nil.
    def self.weapon(ref) = Tile.parse(ref).then { pack(it.pack).weapons[it.index] }

    # Each weapon kind's picture: its first tile, in pack order.
    def self.weapon_art
      @weapon_art ||= packs.each_with_object({}) { |p, art| p.weapons.each { |index, kind| art[kind] ||= "#{p.key}:#{index}" } }.freeze
    end

    # The tile a container is drawn as while open, if it has one.
    def self.opened(ref) = Tile.parse(ref).then { |t| pack(t.pack).opens[t.index]&.then { "#{t.pack}:#{it}" } }

    def self.as_json
      @as_json ||= {
        packs: packs.map { { key: it.key, name: it.name, columns: it.columns, rows: Tile::ROWS, ground: it.ground.to_a.sort, walkable: it.walkable.to_a.sort,
                       flat: it.flat.to_a.sort, overhead: it.overhead.to_a.sort, uses: it.uses, names: it.names } },
        stamps: stamps.map(&:to_h)
      }.freeze
    end

    def self.load
      @load ||= begin
        yaml = YAML.load_file(Rails.root.join("app/models/kenneytiny/catalogue.yml"))
        packs = yaml.map do |key, p|
          Pack.new(key: key, name: p.fetch("name"), columns: Tile::PACKS.fetch(key),
            ground: indices(p["ground"]), walkable: indices(p["walkable"]), flat: indices(p["flat"]), overhead: indices(p["overhead"]),
            uses: p.fetch("uses", {}).flat_map { |kind, spec| indices(spec).map { [ it, kind ] } }.to_h.freeze,
            opens: p.fetch("opens", {}).to_h { |closed, open| [ Integer(closed), Integer(open) ] }.freeze,
            weapons: p.fetch("weapons", {}).to_h { |index, kind| [ Integer(index), kind ] }.freeze, names: p.fetch("names", {}).transform_keys(&:to_i).freeze)
        end
        stamps = yaml.flat_map do |key, p|
          p.fetch("stamps", []).map do |s|
            Stamp.new(id: "#{key}/#{s.fetch('name').parameterize}", pack: key, name: s.fetch("name"), layer: s.fetch("layer", "objects"),
              rows: s.fetch("rows").map { |row| row.map { "#{key}:#{it}" if it } })
          end
        end
        { packs: packs.freeze, stamps: stamps.freeze }
      end
    end

    # "0-2 12 14-15" => Set[0, 1, 2, 12, 14, 15]
    def self.indices(spec)
      spec.to_s.split.flat_map { |part| a, b = part.split("-").map { Integer(it, 10) }; (a..(b || a)).to_a }.to_set.freeze
    end
    private_class_method :load, :indices
  end
end
