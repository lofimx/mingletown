# The rails in the underground stations lay across the line they make: maps
# seeded before are put right, with nothing else on them changed
# (mingletown:seed only makes maps that are missing).
class TurnTheCoasterTracks < ActiveRecord::Migration[8.1]
  STATIONS = %w[ egouts-lapin-perdu egouts-chanterelle ].freeze

  class Map < ActiveRecord::Base
    self.table_name = "pl_maps"
  end

  def up = turn(1)

  def down = turn(0)

  private

  def turn(rot)
    Map.where(slug: STATIONS).find_each do |map|
      data = map.map_data
      data.fetch("objects", []).each { it["rot"] = rot if it["model"] == "coaster-track" }
      map.update_columns(map_data: data, lock_version: map.lock_version + 1)
    end
  end
end
