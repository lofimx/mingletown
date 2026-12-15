class CreateKmMaps < ActiveRecord::Migration[8.1]
  def change
    create_table :km_maps do |t|
      t.string :name, null: false
      t.string :slug, null: false
      t.string :video_mode, null: false, default: "proximity"
      t.jsonb :map_data, null: false, default: {}
      t.timestamps
    end
    add_index :km_maps, :slug, unique: true
  end
end
