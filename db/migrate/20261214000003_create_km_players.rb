# Kenney Mini per-world profile, keyed by name (no foreign key into Mingle Town tables).
class CreateKmPlayers < ActiveRecord::Migration[8.1]
  def change
    create_table :km_players do |t|
      t.string :username, null: false
      t.string :username_key, null: false
      t.string :character
      t.bigint :map_id
      t.float :x
      t.float :z
      t.float :facing, null: false, default: 0.0
      t.timestamps
    end
    add_index :km_players, :username_key, unique: true
  end
end
