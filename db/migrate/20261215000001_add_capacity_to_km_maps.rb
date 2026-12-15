class AddCapacityToKmMaps < ActiveRecord::Migration[8.1]
  def change
    # Max occupants (nil = unlimited). Peer-to-peer calls need a cap for room-wide video.
    add_column :km_maps, :capacity, :integer
  end
end
