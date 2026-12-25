# Insomnia, the Pali world's dream realm (plans/2026-12-25-insomnia-gallia.md):
# where each player was in the waking world and in their dream, the village
# they wake in if they run out of hearts, and what they've done on its maps.
class AddInsomniaToPali < ActiveRecord::Migration[8.1]
  def change
    change_table :pl_players, bulk: true do |t|
      t.jsonb :waking_spot
      t.jsonb :dream_spot
      t.string :refuge
    end

    create_table :pl_deeds do |t|
      t.references :player, null: false, foreign_key: { to_table: :pl_players, on_delete: :cascade }, index: false
      t.string :map_slug, null: false
      t.integer :x, null: false
      t.integer :z, null: false
      t.string :kind, null: false
      t.integer :wounds, null: false, default: 0
      t.timestamps
      t.index [ :player_id, :map_slug, :x, :z ], unique: true
    end
  end
end
