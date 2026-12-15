module Kenneymini
  class Map < ApplicationRecord
    VIDEO_MODES = %w[ proximity explicit ].freeze

    validates :name, :slug, presence: true
    validates :slug, uniqueness: true
    validates :video_mode, inclusion: { in: VIDEO_MODES }

    def self.default = order(:id).first

    def spawn = map_data.fetch("spawn")

    def stream = "kenneymini:map:#{id}"

    def location = "map:#{id}"

    def in_bounds?(x, z)
      x.between?(-0.5, map_data["width"] - 0.5) && z.between?(-0.5, map_data["height"] - 0.5)
    end
  end
end
