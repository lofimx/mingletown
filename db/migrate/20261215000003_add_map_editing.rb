class AddMapEditing < ActiveRecord::Migration[8.1]
  def change
    # World-wide Kenney Mini moderators (claimed names only). Spaces will scope this later.
    create_table :km_moderators do |t|
      t.string :username, null: false
      t.string :username_key, null: false
      t.timestamps
    end
    add_index :km_moderators, :username_key, unique: true

    add_column :km_maps, :deleted_at, :datetime
    add_index :km_maps, :deleted_at
    add_column :km_maps, :lock_version, :integer, null: false, default: 0
  end
end
