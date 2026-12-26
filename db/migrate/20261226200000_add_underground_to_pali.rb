# The underground rollercoaster (plans/2026-12-26-5-merveilles.md,
# -6-underground-ride.md): the ride someone's on, the merveilles they have,
# and the one that follows them.
class AddUndergroundToPali < ActiveRecord::Migration[8.1]
  def change
    add_column :pl_players, :companion, :string

    create_table :pl_rides do |t|
      t.references :player, null: false, foreign_key: { to_table: :pl_players, on_delete: :cascade }, index: { unique: true }
      t.string :to_slug, null: false
      t.integer :arrive_x, null: false
      t.integer :arrive_z, null: false
      t.float :progress, null: false, default: 0.0
      t.datetime :reported_at, null: false
      t.string :speed, null: false, default: "normal"
      t.boolean :reclined, null: false, default: false
      t.boolean :asleep, null: false, default: false
      t.string :meal
      t.string :snack
      t.string :merveille
      t.timestamps
    end

    create_table :pl_merveilles do |t|
      t.references :player, null: false, foreign_key: { to_table: :pl_players, on_delete: :cascade }, index: false
      t.string :kind, null: false
      t.integer :count, null: false, default: 1
      t.timestamps
      t.index [ :player_id, :kind ], unique: true
    end
  end
end
