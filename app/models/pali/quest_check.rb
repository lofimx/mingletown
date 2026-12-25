# Whether every quest can be finished in the world as it's built (pure:
# map_data by slug, the home map, the quests). From the home map's spawn it
# walks everywhere a player can go: through portals and by meditating
# (travel), across maps. Then, for each step:
#   - someone who can finish it stands on a map of the quest's era and
#     region (a quest never leaves its country), within
#     reach of where a player can walk, and inside the hall it names (at);
#   - something it's done to in the world (take) lies within reach;
#   - what it takes can be had: an earlier step or another quest gives it,
#     or something on a map does.
# The quest's starters must be reachable too. Returns the problems, in
# English (none: every quest can be finished).
#
# What NPCs talk about is checked the same way (#persona_problems): each
# stands where a player can talk to them, inside the hall they're said to
# be in (at), and every place they mention (places: models) is on their
# map, near where a player can walk.
module Pali::QuestCheck
  STEPS = [ [ 1, 0 ], [ -1, 0 ], [ 0, 1 ], [ 0, -1 ] ].freeze

  module_function

  def problems(maps:, home:, quests: Pali::Quest.all)
    walkable = reachable(maps, home)
    quests.flat_map { quest_problems(it, maps, walkable, quests) }
  end

  def persona_problems(maps:, home:, personas: Pali::Persona.all)
    walkable = reachable(maps, home)
    personas.flat_map do |persona|
      data = maps[persona.map] or next [ "#{persona.id}: no map #{persona.map}" ]
      found = stands?(persona.id, persona.at, { persona.map => data }, walkable) ? [] : [ "#{persona.id} can't be reached#{" inside the #{persona.at}" if persona.at}" ]
      found + persona.places.reject { near?(data, it, walkable[persona.map]) }.map { "#{persona.id}: no #{it} to be seen on #{persona.map}" }
    end
  end

  # Whether a +model+ (or ground: a paddy) is on the map within two cells of somewhere a player can walk.
  def near?(data, model, cells)
    (data["objects"] + data["ground"]).any? { |o| o["model"] == model && cells.any? { |x, z| [ (x - o["x"]).abs, (z - o["z"]).abs ].max <= 2 } }
  end

  # Every cell a player can stand on, by map, starting from +home+'s spawn.
  def reachable(maps, home)
    seen = Hash.new { |h, k| h[k] = Set.new }
    queue = [ [ home, maps.fetch(home)["spawn"].values_at("x", "z") ] ]
    while (slug, cell = queue.shift)
      data = maps[slug] or next
      next unless open_cells(data).include?(cell) && seen[slug].add?(cell)

      x, z = cell
      STEPS.each { |dx, dz| queue << [ slug, [ x + dx, z + dz ] ] }
      data["portals"].each { |p| queue << [ p["to"], p["arrive"].values_at("x", "z") ] if [ p["x"], p["z"] ] == cell }
      data["objects"].each do |o|
        ways = Pali::Travel.ways(o)
        next if ways.empty? || !Framework::Reach.within?({ "x" => x, "z" => z }, o["x"], o["z"])

        ways.each { |t| queue << [ t["to"], t["arrive"].values_at("x", "z") ] }
      end
    end
    seen
  end

  def open_cells(data)
    @open ||= {}.compare_by_identity
    @open[data] ||= data["ground"].map { [ it["x"], it["z"] ] }.to_set - data["objects"].select { it["blocks"] }.map { [ it["x"], it["z"] ] }
  end

  def quest_problems(quest, maps, walkable, quests)
    era_maps = maps.select { |_, d| d["era"] == quest.era.key && d.fetch("region", Pali::Region::DEFAULT) == quest.region.key }
    found = foreigners(quest)
    found += quest.starts.reject { stands?(it, nil, era_maps, walkable) }.map { "#{quest.id}: #{it} (who starts it) can't be reached" }
    quest.steps.each_with_index do |step, i|
      at = "#{quest.id}/#{step.id}"
      if step.npcs.any? && step.npcs.none? { stands?(it, step.at, era_maps, walkable) }
        found << "#{at}: none of #{step.npcs.join(', ')} can be reached#{" inside the #{step.at}" if step.at}"
      end
      found << "#{at}: nothing to #{step.action} gives #{step.gives}" if step.action && !source?(step.gives, era_maps, walkable)
      found << "#{at}: nothing gives #{step.takes} to bring" if step.takes && !obtainable?(step.takes, quest, i, quests, maps, walkable)
    end
    found
  end

  # Everyone in the quest who lives in another country.
  def foreigners(quest)
    quest.people.map { Pali::Persona.fetch(it) }.reject { it.region == quest.region }.map do |persona|
      "#{quest.id}: #{persona.id} is in #{persona.region.name}, not #{quest.region.name}: quests stay within one region"
    end
  end

  # Whether +persona+ stands somewhere reachable (inside a +hall+ model, if given).
  def stands?(persona, hall, maps, walkable)
    maps.any? do |slug, data|
      data["objects"].any? do |o|
        o["npc"] == persona && in_reach?(walkable[slug], o, "npc") && (hall.nil? || inside?(data, hall, o))
      end
    end
  end

  def source?(item, maps, walkable)
    maps.any? { |slug, data| data["objects"].any? { it["item"] == item && in_reach?(walkable[slug], it, "take") } }
  end

  def obtainable?(item, quest, index, quests, maps, walkable)
    quest.steps.first(index).any? { it.gives == item } ||
      quests.any? { |q| q != quest && q.steps.any? { it.gives == item } } ||
      source?(item, maps, walkable)
  end

  def in_reach?(cells, object, kind)
    cells.any? { |x, z| Framework::Reach.within?({ "x" => x, "z" => z }, object["x"], object["z"], kind:) }
  end

  # Whether +object+ is inside a hall of model +hall+ on this map (its w × d cells round the anchor).
  def inside?(data, hall, object)
    data["objects"].any? do |h|
      next false unless h["model"] == hall && (size = Pali::Catalogue.model(hall)&.hall)

      w, d = h["rot"].to_i.odd? ? size.reverse : size
      (object["x"] - h["x"]).abs <= w / 2 && (object["z"] - h["z"]).abs <= d / 2
    end
  end
end
