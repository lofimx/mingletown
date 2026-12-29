# The witch's castle: how each player stands with theirs, what they keep
# there, how far they are in its books, what they've made to wear, and whose
# castle they're in (null: their own).
class AddCastleToPali < ActiveRecord::Migration[8.1]
  def change
    add_column :pl_players, :host_key, :string
    add_column :pl_players, :outfit, :jsonb

    create_table :pl_castles do |t|
      t.references :player, null: false, foreign_key: { to_table: :pl_players, on_delete: :cascade }, index: { unique: true }
      t.jsonb :rooms, null: false, default: []
      t.datetime :won_at
      t.timestamps
    end

    create_table :pl_stored_items do |t|
      t.references :player, null: false, foreign_key: { to_table: :pl_players, on_delete: :cascade }, index: false
      t.string :place, null: false
      t.string :item, null: false
      t.integer :count, null: false, default: 1
      t.timestamps
      t.index [ :player_id, :place, :item ], unique: true
    end

    create_table :pl_book_readings do |t|
      t.references :player, null: false, foreign_key: { to_table: :pl_players, on_delete: :cascade }, index: false
      t.string :book, null: false
      t.integer :page, null: false, default: 0
      t.datetime :finished_at
      t.timestamps
      t.index [ :player_id, :book ], unique: true
    end
  end
end
