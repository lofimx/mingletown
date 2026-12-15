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

    def self.label(id) = id.delete_prefix("character-").tr("-", " ").capitalize
  end
end
