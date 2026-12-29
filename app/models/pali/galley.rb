# The train's kitchen (plans/2026-12-26-7-train-food.md): what's on the menu
# (Catalogue items to eat), which dish an order asks for, and what the train
# says. Its sentences are all here: a model may sort an order it's never
# heard of (Galley::Order), but never answers. Pure.
module Pali::Galley
  KINDS = %w[ meal snack ].freeze
  GENERIC = { "meal" => "repas", "snack" => "gouter" }.freeze # for any other food
  MAX_ORDER = 100 # characters

  Line = Data.define(:fr, :en)

  # Other words for a dish, besides its names, as Galley.plain writes them.
  ALSO = {
    "pates" => %w[ pasta spaghetti spaghettis nouille nouilles noodles macaroni macaronis lasagne lasagnes ],
    "hamburger" => %w[ burger burgers cheeseburger ],
    "frites" => [ "fries", "french fries", "chips", "frite" ],
    "riz" => %w[ sushi sushis ],
    "crepe" => %w[ pancake pancakes galette ],
    "omelette" => %w[ omelet egg eggs oeuf oeufs ],
    "sandwich" => %w[ sandwiches toast ],
    "soupe" => %w[ soupes potage ],
    "creme-glacee" => [ "glace", "glaces", "ice cream", "icecream", "sorbet" ],
    "popcorn" => [ "pop corn", "mais souffle" ],
    "yaourt" => %w[ yogourt yoghurt yogurt ],
    "biscuit" => %w[ cookie cookies biscuits ],
    "gateau" => %w[ cake cakes gateaux cupcake ],
    "fraises" => %w[ fraise strawberry ],
    "raisin" => %w[ raisins grape ]
  }.freeze

  module_function

  # The picture buttons for +kind+: ten dishes.
  def menu(kind) = Pali::Catalogue.items.values.select { it.eat == kind && !it.castle && GENERIC.values.exclude?(it.key) }

  def dishes = KINDS.flat_map { menu(it) }

  def dish(key) = dishes.find { it.key == key.to_s }

  def generic(kind) = Pali::Catalogue.item(GENERIC.fetch(kind))

  # The dish +text+ names first, in French or English, or nil.
  def named(text)
    said = " #{plain(text)} "
    dishes.filter_map { |dish| (at = names(dish).filter_map { |name| said.index(" #{name} ") }.min) && [ at, dish ] }.min_by(&:first)&.last
  end

  def names(dish)
    own = [ dish.word(Pali::Language.fetch("fr")), dish.name ].map { plain(it) }
    [ *own, *own.map { "#{it}s" }, *ALSO.fetch(dish.key, []) ].uniq
  end

  def plain(text) = text.to_s.downcase.gsub("œ", "oe").unicode_normalize(:nfd).gsub(/\p{M}/, "").gsub(/[^a-z]+/, " ").strip

  # What the train says.

  def question(kind)
    kind == "meal" ? Line.new("Qu'est-ce que tu veux manger ?", "What would you like to eat?") : Line.new("Un petit goûter ? Qu'est-ce que tu veux ?", "A little snack? What would you like?")
  end

  def served(item, kind)
    return Line.new("Voilà ton repas ! Bon appétit !", "Here's your meal! Enjoy it!") if item.key == GENERIC["meal"]
    return Line.new("Voilà ton goûter ! Bon appétit !", "Here's your snack! Enjoy it!") if item.key == GENERIC["snack"]

    Line.new("Voilà #{item.serving} ! Bon appétit !", "Here you are: #{phrase(item)}! Enjoy your #{kind}!")
  end

  def still_have(item) = Line.new("Tu as encore #{item.serving} dans ton sac ! Choisis autre chose.", "You still have #{phrase(item)} in your bag! Choose something else.")

  def not_food = Line.new("Hum… Ça, on ne le mange pas ici ! Choisis autre chose.", "Hmm… We don't eat that here! Choose something else.")

  def phrase(item) = item.phrase || "#{item.name.match?(/\A[aeiou]/i) ? "an" : "a"} #{item.name}"
end
