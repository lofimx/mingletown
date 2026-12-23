module Framework
  # Checks a grid map's map_data from the editor before it's saved, and
  # normalises it (only known keys, integers where expected). Pure:
  # destinations are passed in. Size, spawn, portals and stacking rules are
  # shared; each world's subclass says what a floor tile and an object are
  # (#floor and #object: the normalised hash, or nil after #error).
  #
  #   result = Kenneytiny::MapValidator.call(data, destinations: { "town-square" => { "width" => 20, "height" => 14 } })
  #   result.ok? / result.errors / result.map_data
  class MapValidator
    SIZE = 4..64
    MAX_OBJECTS_PER_CELL = 8
    MAX_LABEL = 40

    Result = Data.define(:errors, :map_data) do
      def ok? = errors.empty?
    end

    def self.call(data, destinations:) = new(data, destinations).call

    def initialize(data, destinations)
      @data = data.is_a?(Hash) ? data.deep_stringify_keys : {}
      @destinations = destinations
      @errors = []
    end

    def call
      width = int(@data["width"], "width")
      height = int(@data["height"], "height")
      @errors << "Width and height must be between #{SIZE.first} and #{SIZE.last}." unless width && height && SIZE.cover?(width) && SIZE.cover?(height)
      return Result.new(errors: @errors, map_data: nil) if @errors.any?

      @width, @height = width, height
      ground = list("ground").filter_map { floor(it) }
      objects = list("objects").filter_map { object(it) }
      check_unique_floors(ground)
      check_stacks(objects)
      blocked = objects.select { it["blocks"] }.map { cell(it) }.to_set
      floors = ground.map { cell(it) }.to_set
      spawn = spawn_point(floors, blocked)
      portals = list("portals").filter_map { portal(it, floors, blocked) }
      check_unique_portals(portals)

      map_data = { "version" => 1, "width" => width, "height" => height, "spawn" => spawn,
                   "ground" => ground, "objects" => objects, "portals" => portals }
      Result.new(errors: @errors.uniq, map_data: @errors.empty? ? map_data : nil)
    end

    private

    def list(key)
      value = @data.fetch(key, [])
      return value if value.is_a?(Array)

      @errors << "#{key} must be a list."
      []
    end

    # The cell of a floor tile or object: its x and z, inside the map.
    def placement(p, what)
      return error("Each #{what} must be an object.") unless p.is_a?(Hash)

      x, z = int(p["x"], "#{what} x"), int(p["z"], "#{what} z")
      return nil unless x && z
      return error("A #{what} at #{x}, #{z} is outside the map.") unless in_bounds?(x, z)

      { "x" => x, "z" => z }
    end

    def floor(_p) = raise(NotImplementedError)

    def object(_p) = raise(NotImplementedError)

    def spawn_point(floors, blocked)
      s = @data["spawn"]
      x, z = (int(s["x"], "spawn x") if s.is_a?(Hash)), (int(s["z"], "spawn z") if s.is_a?(Hash))
      unless x && z && floors.include?([ x, z ]) && !blocked.include?([ x, z ])
        @errors << "The spawn point must be on a floor tile with nothing blocking it."
        return { "x" => x || 0, "z" => z || 0 }
      end
      { "x" => x, "z" => z }
    end

    def portal(p, floors, blocked)
      return error("Each portal must be an object.") unless p.is_a?(Hash)

      x, z = int(p["x"], "portal x"), int(p["z"], "portal z")
      return nil unless x && z
      return error("The portal at #{x}, #{z} must be on a floor tile with nothing blocking it.") unless floors.include?([ x, z ]) && !blocked.include?([ x, z ])

      label = p["label"].to_s.strip
      return error("The portal at #{x}, #{z} needs a label (up to #{MAX_LABEL} characters).") unless label.length.between?(1, MAX_LABEL)

      to = p["to"].to_s
      size = @destinations[to]
      return error("The portal at #{x}, #{z} leads to a map that doesn't exist.") unless size

      a = p["arrive"].is_a?(Hash) ? p["arrive"] : {}
      ax, az = int(a["x"], "arrival x"), int(a["z"], "arrival z")
      unless ax && az && ax.between?(0, size["width"] - 1) && az.between?(0, size["height"] - 1)
        return error("The portal at #{x}, #{z} needs an arrival point inside #{to}.")
      end

      { "x" => x, "z" => z, "to" => to, "label" => label, "arrive" => { "x" => ax, "z" => az } }
    end

    # A sign keeps its text, whether visitors can write on it and an optional
    # link to a page on this site ("sign" => {text, dynamic, link: {label,
    # path}}); a character to talk to (an NPC) keeps only what it says
    # ("sign" => {text}). Anything else loses a "sign". The world says
    # what's what (world::Usables).
    def with_sign(placed, p)
      kind = self.class.module_parent::Usables.describe(placed)&.fetch("kind")
      return placed unless p["sign"].is_a?(Hash) && %w[sign npc].include?(kind)

      text = SignText.clean(p["sign"]["text"])
      at = "#{placed['x']}, #{placed['z']}"
      return npc_words(placed, text, at) if kind == "npc"
      return error("The sign at #{at} is too long: #{SignText::LIMITS}.") if text.nil?

      link = SignLink.clean(p["sign"]["link"])
      return error("The sign at #{at} #{link.message}.") if link.is_a?(SignLink::Invalid)

      placed.merge("sign" => { "text" => text, "dynamic" => p["sign"]["dynamic"] == true, **({ "link" => link } if link) })
    end

    def npc_words(placed, text, at)
      name = self.class.module_parent::Usables.describe(placed)["name"]
      return error("#{name} at #{at} says too much: #{SignText::LIMITS}.") if text.nil?

      placed.merge("sign" => { "text" => text })
    end

    def check_unique_floors(ground)
      dupes = ground.group_by { cell(it) }.select { |_, v| v.size > 1 }.keys
      dupes.each { |x, z| @errors << "The cell at #{x}, #{z} has more than one floor tile." }
    end

    def check_stacks(objects)
      objects.group_by { cell(it) }.each do |(x, z), stack|
        @errors << "The cell at #{x}, #{z} has more than #{MAX_OBJECTS_PER_CELL} objects." if stack.size > MAX_OBJECTS_PER_CELL
      end
    end

    def check_unique_portals(portals)
      portals.group_by { cell(it) }.select { |_, v| v.size > 1 }.each_key { |x, z| @errors << "The cell at #{x}, #{z} has more than one portal." }
    end

    def cell(p) = [ p["x"], p["z"] ]

    def in_bounds?(x, z) = x.between?(0, @width - 1) && z.between?(0, @height - 1)

    def int(value, what)
      return value if value.is_a?(Integer)
      return value.to_i if value.is_a?(Float) && value == value.to_i

      @errors << "#{what.capitalize} must be a whole number."
      nil
    end

    def error(message)
      @errors << message
      nil
    end
  end
end
