module Pali
  # Checks Pali map_data (see Framework::MapValidator, and Pali::Map for the
  # format): every model is in the catalogue, ground is ground, and nothing
  # is out of its era or its region. The map's era, region and place are checked here too, and
  # what Pali objects carry: the item something to take gives ("item": an item key)
  # and a meditation place's travel ("travel": a list of {to, label, flag,
  # arrive: {x, z}} to other maps of this space, each checked like a portal).
  class MapValidator < Framework::MapValidator
    MAX_PLACE = 40
    MAX_LEVEL = 8
    MAX_WAYS = 8 # from one place to meditate

    def call
      @era = Era::ALL.find { it.key == @data["era"] }
      @errors << "The era must be #{Era::ALL.map(&:key).join(' or ')}." unless @era
      @region = Region::ALL.find { it.key == (@data["region"] || Region::DEFAULT) }
      @errors << "The region must be one of #{Region::ALL.map(&:key).join(', ')}." unless @region
      @errors << "#{@region.name} has no places in #{@era.name}." if @era && @region && !@region.era?(@era)
      place = place_name
      refuge = wild_refuge
      result = super
      return result unless result.ok?

      Result.new(errors: [], map_data: result.map_data.merge("era" => @era.key, "region" => @region.key, **({ "place" => place } if place), **refuge.to_h))
    end

    private

    # Whether it's a refuge (true), or whose is (a slug), and where on it you wake.
    def wild_refuge
      refuge, wake = @data.values_at("refuge", "wake")
      return error("The refuge must be a map of this space.") unless [ nil, false, true ].include?(refuge) || @destinations.key?(refuge)
      return error("The place to wake must be a cell.") unless wake.nil? || (wake.is_a?(Hash) && wake.values_at("x", "z").all?(Integer))

      { "refuge" => refuge.presence, "wake" => wake&.slice("x", "z") }.compact
    end

    def place_name
      p = @data["place"] or return nil
      text = p["text"].to_s.strip if p.is_a?(Hash)
      lang = p["lang"] if p.is_a?(Hash)
      return error("The place needs a name (up to #{MAX_PLACE} characters) and a language.") unless text&.length&.between?(1, MAX_PLACE) && Language::ALL.any? { it.code == lang }

      reading = p["reading"].to_s.strip
      { "text" => text, "lang" => lang, **({ "reading" => reading.first(MAX_PLACE) } if reading.present?) }
    end

    def model_placement(p, what)
      cell = placement(p, what) or return nil
      model = Catalogue.model(p["model"])
      at = "#{cell['x']}, #{cell['z']}"
      return error("The #{what} at #{at} has an unknown model.") unless model
      return error("The #{what} at #{at} (#{model.name}) doesn't belong in #{@era.name}.") if @era && !model.in?(@era)
      return error("The #{what} at #{at} (#{model.name}) doesn't belong in #{@region.name}.") if @region && !model.from?(@region)

      [ model, { "model" => model.key, **cell, "rot" => p["rot"].is_a?(Integer) ? p["rot"] % 4 : 0 } ]
    end

    def floor(p)
      model, placed = model_placement(p, "ground tile")
      return nil unless placed
      return error("The ground tile at #{placed['x']}, #{placed['z']} isn't ground.") unless model.ground

      placed.merge(level(p))
    end

    # How high it's drawn, in half cells.
    def level(p) = p["level"].is_a?(Integer) && p["level"].between?(1, MAX_LEVEL) ? { "level" => p["level"] } : {}

    def object(p)
      model, placed = model_placement(p, "object")
      return nil unless placed
      return error("The object at #{placed['x']}, #{placed['z']} is ground.") if model.ground

      placed = placed.merge(level(p)).merge("blocks" => p.key?("blocks") ? p["blocks"] == true : model.blocks)
      placed = castle(placed, p) or return nil
      return npc(placed, p["npc"], p["awaits"]) if model.use == "npc"
      return with_item(placed, p["item"]) if model.use == "take"
      return travel(placed, p["travel"]) if model.use == "meditate" && p.key?("travel")
      return twin(placed, p["twin"]) if model.use == "sleep" && p.key?("twin")
      return coaster(placed, p["ride"]) if model.use == "ride"
      return monster(placed, p["monster"]) if model.key == "monster"
      return enchanted(placed, p["spell"]) if p.key?("spell")
      return guarded(placed, p["guard"]) if p.key?("guard")
      return placed.merge("note" => p["note"].to_s.first(MAX_LABEL)) if p.key?("note")
      return placed.merge("blocks" => true, "tune" => Array(p["tune"]).map(&:to_s)) if p.key?("tune")

      with_sign(placed, p)
    end

    # What the witch's castle's things carry (see Pali::Map).
    def castle(placed, p)
      at = "#{placed['x']}, #{placed['z']}"
      placed = placed.merge(p.slice("bar").select { |_, name| name.is_a?(String) && name.length <= MAX_LABEL }, p.slice("high", "plenty").select { |_, on| on == true })
      if p.key?("pulls")
        return error("The lever at #{at} pulls a bar that isn't there.") unless list("objects").any? { it["bar"] && it["bar"] == p["pulls"] }

        placed = placed.merge("pulls" => p["pulls"])
      end
      %w[ hop shows ].select { p.key?(it) }.each do |field|
        cell = p[field].is_a?(Hash) ? p[field].slice("x", "z") : {}
        return error("What's at #{at} needs a cell of this map to #{field}.") unless inside?(cell)

        placed = placed.merge(field => cell)
      end
      if p.key?("rail")
        return error("The ladder at #{at} needs a rail: two columns, left to right.") unless p["rail"].is_a?(Array) && p["rail"].size == 2 && p["rail"].all?(Integer) && p["rail"][0] <= p["rail"][1] && p["rail"].all? { inside?("x" => it, "z" => placed["z"]) }

        placed = placed.merge("rail" => p["rail"])
      end
      p.key?("glide") ? glide(placed, p["glide"], at) : placed
    end

    def glide(placed, ways, at)
      return error("The ride at #{at} must be a list of ways (up to #{MAX_WAYS}).") unless ways.is_a?(Array) && ways.size.between?(1, MAX_WAYS)

      checked = ways.map { way(it, at) or return nil }
      placed.merge("glide" => checked.map { it.except("flag") })
    end

    def inside?(cell) = cell.values_at("x", "z").all?(Integer) && cell["x"].between?(0, @data["width"].to_i - 1) && cell["z"].between?(0, @data["height"].to_i - 1)

    # Something to take gives one of the catalogue's items, or nothing.
    def with_item(placed, item)
      Catalogue.item(item) ? placed.merge("item" => item) : placed
    end

    def travel(placed, ways)
      ways = [ ways ] if ways.is_a?(Hash) # as it was before journeys
      at = "#{placed['x']}, #{placed['z']}"
      return error("The travel at #{at} must be a list of ways (up to #{MAX_WAYS}).") unless ways.is_a?(Array) && ways.size <= MAX_WAYS

      checked = ways.map { way(it, at) or return nil }
      return error("The travel at #{at} has two ways to the same place.") if checked.uniq { it["to"] }.size < checked.size

      checked.any? ? placed.merge("travel" => checked) : placed
    end

    # One way out of a place to meditate.
    def way(t, at)
      return error("Each way of the travel at #{at} must be an object.") unless t.is_a?(Hash)

      label = t["label"].to_s.strip
      return error("The travel at #{at} needs a label (up to #{MAX_LABEL} characters).") unless label.length.between?(1, MAX_LABEL)

      size = @destinations[t["to"].to_s] or return error("The travel at #{at} leads to a map that doesn't exist.")
      a = t["arrive"].is_a?(Hash) ? t["arrive"] : {}
      ax, az = int(a["x"], "arrival x"), int(a["z"], "arrival z")
      return error("The travel at #{at} needs an arrival point inside #{t['to']}.") unless ax&.between?(0, size["width"] - 1) && az&.between?(0, size["height"] - 1)

      return error("The travel at #{at} has an unknown flag.") unless t["flag"].nil? || Region::ALL.any? { it.key == t["flag"] }

      { "to" => t["to"].to_s, "label" => label, "flag" => t["flag"], "arrive" => { "x" => ax, "z" => az } }
    end

    # The bed this one is always the other end of.
    def twin(placed, t) = other_end(placed, t, "bed")&.then { placed.merge("twin" => it) }

    # The underground train, and the station it goes to.
    def coaster(placed, t) = other_end(placed, t, "train")&.then { placed.merge("ride" => it) }

    # Where +what+ leads: {to, arrive}, a cell of another map of this space.
    def other_end(placed, t, what)
      at = "#{placed['x']}, #{placed['z']}"
      return error("The #{what} at #{at} must say where it leads.") unless t.is_a?(Hash)

      size = @destinations[t["to"].to_s] or return error("The #{what} at #{at} leads to a map that doesn't exist.")
      a = t["arrive"].is_a?(Hash) ? t["arrive"] : {}
      ax, az = int(a["x"], "arrival x"), int(a["z"], "arrival z")
      return error("The #{what} at #{at} needs an arrival point inside #{t['to']}.") unless ax&.between?(0, size["width"] - 1) && az&.between?(0, size["height"] - 1)

      { "to" => t["to"].to_s, "arrive" => { "x" => ax, "z" => az } }
    end

    def monster(placed, id)
      at = "#{placed['x']}, #{placed['z']}"
      return error("The monster at #{at} must be one of #{Monster.all.map(&:id).join(', ')}.") unless Monster.all.any? { it.id == id }
      return error("There are no monsters in #{@era.name} (at #{at}).") if @era && !@era.dream?

      placed.merge("blocks" => false, "monster" => id)
    end

    # In the way until a spell (a Catalogue item) is cast by it.
    def enchanted(placed, spell)
      return error("What's at #{placed['x']}, #{placed['z']} needs a spell that doesn't exist.") unless Catalogue.item(spell)&.spell

      placed.merge("blocks" => true, "spell" => spell)
    end

    # In the way until the monster that lives at +home+ is beaten.
    def guarded(placed, home)
      return error("What's at #{placed['x']}, #{placed['z']} must be guarded by the monster at a cell.") unless lair?(home)

      placed.merge("blocks" => true, "guard" => home.slice("x", "z"))
    end

    def lair?(home) = home.is_a?(Hash) && list("objects").any? { it["monster"] && it.values_at("x", "z") == home.values_at("x", "z") }

    # A gate is a portal that needs items.
    def portal(p, floors, blocked)
      portal = super or return nil
      return portal unless p.key?("needs")

      needs = Array(p["needs"])
      return error("The gate at #{portal['x']}, #{portal['z']} needs something that doesn't exist.") if needs.empty? || needs.any? { Catalogue.item(it).nil? }

      portal.merge("needs" => needs)
    end

    # Someone to talk to: a persona of this map's era and region, always in the way.
    def npc(placed, id, awaits = nil)
      persona = Persona.all.find { it.id == id }
      at = "#{placed['x']}, #{placed['z']}"
      return error("The person at #{at} needs to be someone (one of #{Persona.all.map(&:id).join(', ')}).") unless persona
      return error("#{persona.name(Language.fetch('pi'))} (at #{at}) doesn't live in #{@era.name}.") if @era && persona.era != @era
      return error("#{persona.name(Language.fetch('pi'))} (at #{at}) doesn't live in #{@region.name}.") if @region && persona.region != @region

      return error("#{persona.id} (at #{at}) waits for a monster that isn't there.") if awaits && !lair?(awaits)

      placed.merge("blocks" => true, "npc" => persona.id, **(awaits ? { "awaits" => awaits.slice("x", "z") } : {}))
    end
  end
end
