# The storyboard (doc/storyboard.md): every quest, and everything great that
# can be won, written for people to read and edit. The prose is theirs; the
# facts beside it (who, what's taken and given, coins) are the game's, and
# #differences says where the two disagree, either way: something to build,
# or something to write down. The test suite wants none.
#
#   ### The lost bunny · Le lapin perdu (`ga_lapin`)
#   Lapin-Perdu, le parc. Starts with Pompon, Biscotte. Anything else is prose.
#   1. `ask`, with Pompon, Biscotte: any prose. *Easy. Gives: gate key.*
#
#   | `panier` | picnic basket | panier de pique-nique | `ga_pique_nique` | La route des Songes | any prose |
#
# A quest without an id in its heading is an idea: nobody checks it. Pure,
# but for reading the file.
class Pali::Storyboard
  FILE = Rails.root.join("doc/storyboard.md")
  HEADING = /\A### (?<titles>.+?) \(`(?<id>\w+)`\)\s*\z/
  STARTS = /\bStarts with (?<names>[^.]+)\./
  STEP = /\A\d+\. `(?<id>\w+)`(?:, with (?<names>[^:]+))?: .*?(?: \*(?<facts>[^*]+)\*)?\s*\z/
  PRIZE = /\A\| `(?<key>[\w-]+)` \| (?<name>[^|]+) \| (?<french>[^|]*) \| (?<from>[^|]+) \| (?<opens>[^|]*) \|/

  Entry = Data.define(:titles, :starts, :steps)
  Step = Data.define(:id, :names, :facts) do
    def to_s = "`#{id}`#{", with #{names.join(", ")}" if names.any?}: … #{"*#{facts}*" if facts.present?}".strip
  end
  Prize = Data.define(:name, :french, :from, :opens) do
    def to_s = [ name, french, from.map { "`#{it}`" }.join(", "), opens.join("; ") ].join(" | ")
  end

  attr_reader :quests, :prizes

  def self.current = parse(FILE.read)

  # What the game says.
  def self.of_game(quests: Pali::Quest.all)
    new(quests: quests.to_h { [ it.id, entry(it) ] }, prizes: prizes(quests))
  end

  def self.parse(text)
    quests, prizes, id = {}, {}, nil
    text.each_line(chomp: true) do |line|
      if line.start_with?("#")
        heading = line.match(HEADING)
        id = heading && heading[:id]
        quests[id] = Entry.new(titles: heading[:titles].split(" · "), starts: [], steps: []) if id
      elsif (prize = line.match(PRIZE))
        prizes[prize[:key]] = Prize.new(name: prize[:name].strip, french: prize[:french].strip, from: prize[:from].scan(/`(\w+)`/).flatten.sort, opens: prize[:opens].split(";").map(&:strip))
      elsif id && (step = line.match(STEP))
        quests[id].steps << Step.new(id: step[:id], names: names(step[:names]), facts: step[:facts].to_s)
      elsif id && (starts = line.match(STARTS))
        quests[id] = quests[id].with(starts: names(starts[:names]))
      end
    end
    new(quests:, prizes:)
  end

  def self.entry(quest)
    Entry.new(titles: [ quest.name || "An errand", quest.title_fr ].compact, starts: called(quest.starts),
              steps: quest.steps.map { Step.new(id: it.id, names: called(it.npcs), facts: facts(it)) })
  end

  # A step's facts, as they're written.
  def self.facts(step)
    items = ->(keys) { keys.map { Pali::Catalogue.item(it).name }.join(", ") }
    [ ("May be skipped." if step.optional), ("Easy." if step.easy), ("Hidden." if step.hidden),
      ("Card: « #{step.card["text"]} »" if step.card), ("Do: #{step.action}." if step.action && !step.card),
      ("Takes: #{items.(step.takes)}." if step.takes.any?), ("Costs: #{step.cost}." if step.cost.positive?),
      ("Gives: #{items.([ step.gives ])}." if step.gives), ("Pays: #{step.coins}." if step.coins.positive?), ("Feeds you." if step.feeds) ].compact.join(" ")
  end

  # What's great to have: magic words, weapons, and whatever a quest gives that no quest takes back; and the ways it opens.
  def self.prizes(quests)
    from = quests.flat_map { |q| q.steps.filter_map { |s| [ s.gives, q.id ] if s.gives } }.group_by(&:first).transform_values { |pairs| pairs.map(&:last).uniq.sort }
    taken = quests.reject(&:errand?).flat_map(&:steps).flat_map(&:takes)
    great = Pali::Catalogue.items.values.select { it.spell || it.weapon || (from.key?(it.key) && taken.exclude?(it.key)) }
    great.to_h { [ it.key, Prize.new(name: it.name, french: it.words["fr"].to_s, from: from.fetch(it.key, []), opens: gates.fetch(it.key, [])) ] }
  end

  # The places each thing opens the way to, by its key.
  def self.gates
    @gates ||= Pali::SeedMap::MAPS.keys.flat_map { |slug| Array(Pali::SeedMap.draw(slug)["portals"]) }
                                  .flat_map { |way| Array(way["needs"]).map { [ it, Pali::SeedMap::MAPS.dig(way["to"], :name) ] } }
                                  .group_by(&:first).transform_values { |pairs| pairs.map(&:last).uniq }
  end

  def self.called(ids) = ids.map { Pali::Persona.fetch(it).latin_name }

  def self.names(list) = list.to_s.split(/, | or /).map(&:strip)

  private_class_method :called, :names

  def initialize(quests:, prizes:)
    @quests = quests
    @prizes = prizes
  end

  # Where this one and +game+ disagree, a sentence each.
  def differences(game = self.class.of_game)
    unequal(quests, game.quests).flat_map { |id, ours, theirs| ours && theirs ? unlike(id, ours, theirs) : [ missing("quest", id, ours) ] } +
      unequal(prizes, game.prizes).map { |key, ours, theirs| ours && theirs ? "#{key}: the storyboard says “#{ours}”, the game “#{theirs}”" : missing("prize", key, ours) }
  end

  private

  def unequal(ours, theirs) = (ours.keys | theirs.keys).filter_map { [ it, ours[it], theirs[it] ] if ours[it] != theirs[it] }

  def missing(kind, id, ours) = "#{id}: a #{kind} only in the #{ours ? "storyboard" : "game"}"

  def unlike(id, ours, theirs)
    said = [ ([ "titles", ours.titles, theirs.titles ] if ours.titles != theirs.titles), ([ "starts with", ours.starts, theirs.starts ] if ours.starts != theirs.starts) ].compact
             .map { |what, a, b| "#{id}: #{what}: the storyboard says “#{a.join(", ")}”, the game “#{b.join(", ")}”" }
    length = [ ours.steps.size, theirs.steps.size ].max
    said + length.times.filter_map do |i|
      a, b = ours.steps[i], theirs.steps[i]
      "#{id}, step #{i + 1}: the storyboard says “#{a || "nothing"}”, the game “#{b || "nothing"}”" if a != b
    end
  end
end
