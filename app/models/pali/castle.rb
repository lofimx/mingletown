module Pali
  # How a player stands with the witch's castle: the rooms they've been in,
  # and when they won it. Everyone has a castle of their own, on the same
  # maps (Pali::Map#hosted_by). It's won once QUESTS are done, in any order;
  # whoever has won theirs may be visited there (Castle.doors).
  class Castle < ApplicationRecord
    GROUNDS = "chateau".freeze
    ROOMS = %w[ chateau-bottes chateau-toilettes chateau-cuisine chateau-chambre chateau-livres chateau-potions chateau-jardin ].freeze # to explore
    CELLAR = "chateau-grotte".freeze # the secret one: finding it is a quest of its own
    INSIDE = [ *ROOMS, CELLAR ].freeze
    QUESTS = %w[ ga_visite ga_passage ga_luc ].freeze

    belongs_to :player

    scope :won, -> { where.not(won_at: nil) }

    def self.inside?(slug) = INSIDE.include?(slug)

    def self.of(player)
      create_or_find_by!(player:)
    end

    # +player+ has come into +map+: what quest that finishes, if any. Only their own castle counts.
    def self.visited(player, map)
      return unless ROOMS.include?(map.slug) && player.at_home?

      castle = of(player)
      castle.with_lock { castle.update!(rooms: castle.rooms | [ map.slug ]) }
      Quests.new(player).act("explore") if (ROOMS - castle.rooms).empty?
    end

    # Theirs now, if the three great quests are done and it wasn't yet: the outcome.
    def self.crown(player)
      return unless QuestState.where(player:, quest: QUESTS).where.not(done_at: nil).count == QUESTS.size

      castle = of(player)
      return if castle.won?

      castle.update!(won_at: Time.current)
      Quests.new(player).act("own")
    end

    # The castles whose door is open to +player+ now, theirs first: and those
    # of whoever has won one and is on the grounds, or at home in it.
    def self.doors(player, grounds)
      maps = grounds.space.maps.live.where(slug: INSIDE)
      near = grounds.occupant_keys
      owners = Player.where(id: won.select(:player_id)).where.not(id: player.id).order(:username)
      [ player, *owners.select { |owner| near.include?(owner.username_key) || at_home?(owner, maps) } ]
    end

    def self.at_home?(owner, maps)
      map = maps.find { it.id == owner.map_id } if owner.at_home?
      map ? map.hosted_by(owner).occupant_keys.include?(owner.username_key) : false
    end
    private_class_method :at_home?

    def won? = won_at.present?
  end
end
