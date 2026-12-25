class CreatePlHearings < ActiveRecord::Migration[8.1]
  # What the world's recogniser heard (phase 7): one row per push-to-talk
  # clip, for the daily limit and the monthly ceiling (Pali::Usage). The
  # audio isn't kept, nor what was heard.
  def change
    create_table :pl_hearings do |t|
      t.references :player, null: false, foreign_key: { to_table: :pl_players }
      t.string :language, null: false
      t.string :engine, null: false
      t.float :seconds
      t.decimal :cost, precision: 12, scale: 8, null: false, default: 0
      t.integer :ms
      t.datetime :created_at, null: false
    end
    add_index :pl_hearings, [ :player_id, :created_at ]
    add_index :pl_hearings, :created_at
  end
end
