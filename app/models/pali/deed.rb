module Pali
  # What one player has done at one cell of a map: a spell cleared what was
  # in the way (cleared), they took what lay there (taken), or they fought
  # the monster that lives there (wounded, then beaten; or befriended, for good). Kept per player, so
  # everyone finds the dream realm new.
  class Deed < ApplicationRecord
    KINDS = %w[ cleared taken wounded beaten befriended ].freeze

    belongs_to :player

    validates :kind, inclusion: { in: KINDS }

    def self.on(player, map) = where(player:, map_slug: map.slug)

    def self.at(player, map, x, z) = on(player, map).find_by(x:, z:)

    # Notes +kind+ at a cell (with a monster's +wounds+), over what was there before.
    def self.note(player, map, x, z, kind, wounds: 0)
      deed = on(player, map).find_or_initialize_by(x:, z:)
      deed.update!(kind:, wounds:, updated_at: Time.current)
      deed
    rescue ActiveRecord::RecordNotUnique
      retry
    end

    # What the client must know on arriving: what's gone from the map now.
    def self.wire(player, map, now: Time.current)
      on(player, map).filter_map do |deed|
        next if deed.kind == "wounded" || (deed.kind == "beaten" && Monster.back?(deed.updated_at, now:))

        { x: deed.x, z: deed.z, kind: deed.kind, back_at: (((deed.updated_at + Monster::AWAY).to_f * 1000).round if deed.kind == "beaten") }.compact
      end
    end
  end
end
