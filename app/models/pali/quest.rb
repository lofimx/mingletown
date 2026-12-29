# A quest (app/models/pali/quests/<id>.yml): steps, each finished by an NPC
# (an event from Pali::Reply's closed list, which the server checks) or by
# an action in the world. See goat.yml for the format. Pure: Pali::Quests
# runs them. A step may take several items (takes: a list), all at once, and
# give coins as well as an item, cost coins (never more than you have), and
# feed you (your hearts are full again).
#
# An errand (errand: true) is a quest of one step that's always there to be
# done again: buying something (not while you carry one), or eating. It's
# celebrated the first time only, and never if it has no name.
#
# For whoever plays it (Pali::Journal): name, and a title and hints in the
# language of a place where only one is spoken (title_fr, hint_fr: their
# words are in the signs' glossary); a step that's hidden isn't pointed out
# in the world. An easy step is done by any real answer in the language
# (Pali::Quests#tried). An escort is someone you bring to somebody: they
# follow you once a step is done, and stay there once the quest is
# (Pali::Escort). A reading quest's steps are cards (Pali::Reading).
class Pali::Quest
  DIR = Rails.root.join("app/models/pali/quests")

  Step = Data.define(:id, :npcs, :at, :tell, :meanwhile, :events, :action, :takes, :gives, :also, :coins, :cost, :feeds, :judge, :optional, :easy, :hidden, :hint, :hint_fr, :card) do
    # What whoever holds up a card is told, unless the quest says better.
    CARD = "You're holding a big card for the learner to read: « %s ». If they ask about it, tell them to press the book beside you; don't say what it means."

    def self.from(data)
      new(id: data.fetch("id"), npcs: Array(data["npcs"]).freeze, at: data["at"], tell: data["tell"] || (format(CARD, data["text"]) if data["action"] == "card"), meanwhile: data["meanwhile"],
          events: Array(data["events"]).freeze, action: data["action"], takes: Array(data["takes"]).freeze, gives: data["gives"], also: Array(data["also"]).freeze, coins: data.fetch("coins", 0),
          cost: data.fetch("cost", 0), feeds: data["feeds"] == true,
          judge: data["judge"], optional: data["optional"] == true, easy: data["easy"] == true, hidden: data["hidden"] == true,
          hint: data["hint"], hint_fr: data["hint_fr"], card: (data.slice("text", "picture", "others").freeze if data["action"] == "card"))
    end

    # Everything it gives: the thing itself, and what comes with it (also: a book's magic word).
    def gifts = [ gives, *also ].compact

    # Whether +event+ ({"type", "quest", "step", "item"}) from +persona+
    # would finish this step of +quest+: named outright, or by its item.
    def finished_by?(event, persona, quest)
      return false unless npcs.include?(persona) && events.include?(event["type"])
      return true if event["quest"] == quest && event["step"] == id

      case event["type"]
      when "ask_for" then takes.include?(event["item"])
      when "give_item" then gives.present? && event["item"] == gives
      else false
      end
    end
  end

  Escort = Data.define(:npc, :from, :to, :map, :x, :z, :rot)

  attr_reader :id, :era, :region, :name, :title_fr, :starts, :steps, :done_tell, :escort

  def self.all
    @all ||= Dir[DIR.join("*.yml")].sort.map { new(File.basename(it, ".yml"), YAML.load_file(it)) }.freeze
  end

  def self.fetch(id) = all.find { it.id == id.to_s } || raise(KeyError, "no quest #{id.inspect}")

  def initialize(id, data)
    @id = id
    @era = Pali::Era.fetch(data.fetch("era"))
    @region = Pali::Region.fetch(data.fetch("region", Pali::Region::DEFAULT))
    @errand = data["errand"] == true
    @name = @errand ? data["name"] : data.fetch("name")
    @starts = Array(data["starts"]).freeze
    @steps = data.fetch("steps").map { Step.from(it) }.freeze
    @done_tell = data["done"]
    @title_fr = data["title_fr"]
    @reading = data["reading"] == true
    @escort = data["escort"]&.then { Escort.new(npc: it.fetch("npc"), from: it.fetch("from"), to: it.fetch("to"), map: it.fetch("map"), x: it.fetch("x"), z: it.fetch("z"), rot: it.fetch("rot", 0)) }
  end

  def errand? = @errand

  # Whether it's cards to read (Pali::Reading).
  def reading? = @reading

  # Everyone with a part in it: its starters and the NPCs of its steps.
  def people = (starts + steps.flat_map(&:npcs)).uniq

  # The steps that could be done next, from step +at+: it, and past it
  # while they're optional.
  def open_steps(at)
    steps.drop(at).slice_after { !it.optional }.first || []
  end

  def index(step) = steps.index(step)

  # What finishing it is remembered by, as item keys: what it gave to keep,
  # else what it was all about; perhaps nothing.
  def trophies
    given, taken = steps.flat_map(&:gifts), steps.flat_map(&:takes)
    (given - taken).presence || taken
  end

  def size = steps.size
end
