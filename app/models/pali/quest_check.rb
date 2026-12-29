# Whether every quest can be finished in the world as it's built (pure:
# map_data by slug, the home map, the quests). From the home map's spawn it
# walks everywhere a player can go: through portals and by meditating
# (travel), across maps. Then, for each step:
#   - someone who can finish it stands on a map of the quest's era and
#     region (a quest never leaves its country), within
#     reach of where a player can walk, and inside the hall it names (at);
#   - what it's done to in the world lies within reach: a thing to take, or
#     somewhere to read, a story, a drawing board, a boss to befriend (USES);
#     In the witch's castle, a bar is out of the way once its lever can be got
#     to, a hop is a step, and a glide a way to another map;
#   - what it takes can be had: an earlier step or another quest gives it,
#     or something on a map does.
# In the dream realm the way itself depends on quests: gates need items and
# some things in the way need spells. So it's walked in rounds (explore):
# what can be reached and done so far gives items, which open more, until
# nothing changes. What a monster guards opens once a player can get to it,
# and a door with a tune once they can get to its bells. The quest's starters must be reachable too. Returns the problems, in
# English (none: every quest can be finished).
#
# What NPCs talk about is checked the same way (#persona_problems): each
# stands where a player can talk to them, inside the hall they're said to
# be in (at), and every place they mention (places: models) is on their
# map, near where a player can walk.
module Pali::QuestCheck
  # What the actions besides "take" are done at: a catalogue use.
  USES = { "read" => "recital", "story" => "story", "draw" => "draw", "mix" => "mix", "spread" => "spread", "book" => "books" }.freeze
  STEPS = [ [ 1, 0 ], [ -1, 0 ], [ 0, 1 ], [ 0, -1 ] ].freeze

  module_function

  def problems(maps:, home:, quests: Pali::Quest.all)
    walkable = explore(maps, home, quests)
    quests.flat_map { quest_problems(it, maps, walkable, quests) }
  end

  def persona_problems(maps:, home:, personas: Pali::Persona.all)
    walkable = explore(maps, home)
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

  # Every cell a player can come to stand on, by map, starting from +home+'s
  # spawn, doing whatever quests they can as they go.
  def explore(maps, home, quests = Pali::Quest.all)
    items = Set[]
    loop do
      walkable = reachable(maps, home, items)
      more = items | had(maps, walkable, quests, items) | opened(maps, walkable) | lifted(maps, walkable, items)
      return walkable if more == items

      items = more
    end
  end

  # What's no longer in the way, as [slug, x, z]: its monster, or its bells, can be got to.
  def opened(maps, walkable)
    maps.flat_map do |slug, data|
      data["objects"].select do |o|
        next walkable[slug].include?(o["guard"].values_at("x", "z")) if o["guard"]

        o["tune"]&.all? { |note| data["objects"].any? { it["note"] == note && in_reach?(walkable[slug], it, "bell") } }
      end.map { [ slug, it["x"], it["z"] ] }
    end.to_set
  end

  # The bars out of the way, as [slug, :bar, name]: a lever that pulls it can be got to, or its hollow wall, with powder to spread.
  def lifted(maps, walkable, items)
    maps.flat_map do |slug, data|
      data["objects"].filter_map { it["bar"] }.uniq.select do |bar|
        data["objects"].any? do |o|
          (o["pulls"] == bar || o["bar"] == bar && items.include?("poudre") && Pali::Catalogue.model(o["model"])&.use == "spread") && in_reach?(walkable[slug], o, nil)
        end
      end.map { [ slug, :bar, it ] }
    end.to_set
  end

  # The items to be had from +walkable+, holding +items+ (or having held them).
  def had(maps, walkable, quests, items)
    lying = maps.flat_map { |slug, data| data["objects"].select { it["item"] && in_reach?(walkable[slug], it, "take") }.map { it["item"] } }
    given = quests.flat_map do |quest|
      done = quest.steps.take_while do |step|
        step.optional || ((step.takes - items.to_a).empty? && (step.action ? doable?(step, maps, walkable) : step.npcs.any? { stands?(it, step.at, maps, walkable) }))
      end
      done.flat_map(&:gifts)
    end
    (lying + given).to_set
  end

  # Every cell a player can stand on, by map, starting from +home+'s spawn, with +items+.
  def reachable(maps, home, items = Set[])
    seen = Hash.new { |h, k| h[k] = Set.new }
    open = maps.to_h { |slug, data| [ slug, open_cells(data, items, slug) ] }
    ways = maps.transform_values { ways_on(maps, it) }
    queue = [ [ home, maps.fetch(home)["spawn"].values_at("x", "z") ] ]
    while (slug, cell = queue.shift)
      data = maps[slug] or next
      next unless open[slug].include?(cell) && seen[slug].add?(cell)

      x, z = cell
      STEPS.each { |dx, dz| queue << [ slug, [ x + dx, z + dz ] ] }
      data["portals"].each { |p| queue << [ p["to"], p["arrive"].values_at("x", "z") ] if [ p["x"], p["z"] ] == cell && (Array(p["needs"]) - items.to_a).empty? }
      data["objects"].each { |o| queue << [ slug, o["hop"].values_at("x", "z") ] if o["hop"] && Framework::Reach.within?({ "x" => x, "z" => z }, o["x"], o["z"]) }
      ways[slug].each { |o, to| to.each { |t| queue << [ t["to"], t["arrive"].values_at("x", "z") ] } if Framework::Reach.within?({ "x" => x, "z" => z }, o["x"], o["z"]) }
    end
    seen
  end

  # The objects that take you elsewhere (places to meditate, beds), each with where to.
  def ways_on(maps, data)
    data["objects"].map { [ it, Pali::Travel.ways(it) + Array(it["glide"]) + asleep(maps, data, it) ] }.reject { it[1].empty? }
  end

  # Where a bed leads the first time: to its twin, else into the dream realm's beginning.
  def asleep(maps, data, object)
    return [] unless Pali::Catalogue.model(object["model"])&.use == "sleep"
    return [ object["twin"] ] if object["twin"]

    start = maps[Pali::Dreams::START]
    data["era"] == "dream" || start.nil? ? [] : [ { "to" => Pali::Dreams::START, "arrive" => start["spawn"] } ]
  end

  # The cells with ground and nothing in the way; a spell among +items+ clears what waits for it.
  def open_cells(data, items = Set[], slug = nil)
    data["ground"].map { [ it["x"], it["z"] ] }.to_set - data["objects"].select { it["blocks"] && !items.include?(it["spell"]) && !items.include?([ slug, it["x"], it["z"] ]) && !items.include?([ slug, :bar, it["bar"] ]) }.map { [ it["x"], it["z"] ] }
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
      found << "#{at}: nothing to #{step.action}#{" gives #{step.gives}" if step.gives}" if step.action && !doable?(step, era_maps, walkable)
      step.takes.reject { obtainable?(it, quest, i, quests, maps, walkable) }.each { found << "#{at}: nothing gives #{it} to bring" }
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

  # Whether +step+'s action can be done: what it's done to is in reach.
  def doable?(step, maps, walkable)
    return true if step.card # held up by its npcs, who are checked as anyone is
    return true if step.action == "own" # once the castle's great quests are done, each checked by itself
    return Pali::Castle::ROOMS.all? { walkable[it].present? } if step.action == "explore"

    return source?(step.gives, maps, walkable) if step.action == "take"

    maps.any? do |slug, data|
      data["objects"].any? do |o|
        next walkable[slug].include?(o.values_at("x", "z")) if step.action == "befriend" && o["monster"] && Pali::Monster.fetch(o["monster"]).finish

        USES.key?(step.action) && Pali::Catalogue.model(o["model"])&.use == USES[step.action] && in_reach?(walkable[slug], o, nil)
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
