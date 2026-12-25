module Pali
  # Checks Pali map_data (see Framework::MapValidator, and Pali::Map for the
  # format): every model is in the catalogue, ground is ground, and nothing
  # is out of its era or its region. The map's era, region and place are checked here too, and
  # what Pali objects carry: the item something to take gives ("item": an item key)
  # and a meditation place's travel ("travel": a list of {to, label, flag,
  # arrive: {x, z}} to other maps of this space, each checked like a portal).
  class MapValidator < Framework::MapValidator
    MAX_PLACE = 40
    MAX_WAYS = 8 # from one place to meditate

    def call
      @era = Era::ALL.find { it.key == @data["era"] }
      @errors << "The era must be #{Era::ALL.map(&:key).join(' or ')}." unless @era
      @region = Region::ALL.find { it.key == (@data["region"] || Region::DEFAULT) }
      @errors << "The region must be one of #{Region::ALL.map(&:key).join(', ')}." unless @region
      @errors << "#{@region.name} has no places in #{@era.name}." if @era && @region && !@region.era?(@era)
      place = place_name
      result = super
      return result unless result.ok?

      Result.new(errors: [], map_data: result.map_data.merge("era" => @era.key, "region" => @region.key, **({ "place" => place } if place)))
    end

    private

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

      placed
    end

    def object(p)
      model, placed = model_placement(p, "object")
      return nil unless placed
      return error("The object at #{placed['x']}, #{placed['z']} is ground.") if model.ground

      placed = placed.merge("blocks" => p.key?("blocks") ? p["blocks"] == true : model.blocks)
      return npc(placed, p["npc"]) if model.use == "npc"
      return with_item(placed, p["item"]) if model.use == "take"
      return travel(placed, p["travel"]) if model.use == "meditate" && p.key?("travel")

      with_sign(placed, p)
    end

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

    # Someone to talk to: a persona of this map's era and region, always in the way.
    def npc(placed, id)
      persona = Persona.all.find { it.id == id }
      at = "#{placed['x']}, #{placed['z']}"
      return error("The person at #{at} needs to be someone (one of #{Persona.all.map(&:id).join(', ')}).") unless persona
      return error("#{persona.name(Language.fetch('pi'))} (at #{at}) doesn't live in #{@era.name}.") if @era && persona.era != @era
      return error("#{persona.name(Language.fetch('pi'))} (at #{at}) doesn't live in #{@region.name}.") if @region && persona.region != @region

      placed.merge("blocks" => true, "npc" => persona.id)
    end
  end
end
