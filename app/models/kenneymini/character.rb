module Kenneymini
  # The playable Mini Characters models (all share one rig and its 32 clips).
  module Character
    ALL = %w[
      character-female-a character-female-b character-female-c character-female-d
      character-female-e character-female-f
      character-male-a character-male-b character-male-c character-male-d
      character-male-e character-male-f character-male-g
      character-alien character-knight character-raider character-robot
      character-soldier character-worker character-zombie
    ].freeze

    def self.valid?(id) = ALL.include?(id)

    # The Welcome room's greeter (an NPC), so nobody is given it at random.
    SECURITY = "character-male-c"

    # A character for a name that hasn't chosen one (they can change it from the menu).
    def self.random(random: Random) = (ALL - [ SECURITY ]).sample(random: random)

    # Display names for the generic "female/male" models (see doc/characters.md).
    # The others are named after their model: "character-knight" => "Knight".
    NAMES = {
      "character-female-a" => "Lofstrand",
      "character-female-b" => "Buns",
      "character-female-c" => "Hairband",
      "character-female-d" => "Pony Suit",
      "character-female-e" => "White Suit",
      "character-female-f" => "Suspenders",
      "character-male-a" => "Glasses",
      "character-male-b" => "Bald Beard",
      "character-male-c" => "Security",
      "character-male-d" => "Black Suit",
      "character-male-e" => "Blacksmith",
      "character-male-f" => "Lumberjack",
      "character-male-g" => "Pirate"
    }.freeze

    def self.label(id) = NAMES.fetch(id) { id.delete_prefix("character-").tr("-", " ").capitalize }
  end
end
