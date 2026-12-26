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
class Pali::Quest
  DIR = Rails.root.join("app/models/pali/quests")

  Step = Data.define(:id, :npcs, :at, :tell, :meanwhile, :events, :action, :takes, :gives, :coins, :cost, :feeds, :judge, :optional) do
    def self.from(data)
      new(id: data.fetch("id"), npcs: Array(data["npcs"]).freeze, at: data["at"], tell: data["tell"], meanwhile: data["meanwhile"],
          events: Array(data["events"]).freeze, action: data["action"], takes: Array(data["takes"]).freeze, gives: data["gives"], coins: data.fetch("coins", 0),
          cost: data.fetch("cost", 0), feeds: data["feeds"] == true,
          judge: data["judge"], optional: data["optional"] == true)
    end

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

  attr_reader :id, :era, :region, :name, :starts, :steps, :done_tell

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
  end

  def errand? = @errand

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
    given, taken = steps.filter_map(&:gives), steps.flat_map(&:takes)
    (given - taken).presence || taken
  end

  def size = steps.size
end
