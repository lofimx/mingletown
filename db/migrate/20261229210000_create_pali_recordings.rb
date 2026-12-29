# What players said, whole, and how it went to be heard (Pali::Recording).
class CreatePaliRecordings < ActiveRecord::Migration[8.1]
  def change
    add_column :pl_hearings, :text, :text
    add_column :pl_hearings, :keyterms, :jsonb, null: false, default: []

    create_table :pl_recordings do |t|
      t.references :player, null: false, foreign_key: { to_table: :pl_players, on_delete: :cascade }, index: false
      t.references :hearing, foreign_key: { to_table: :pl_hearings, on_delete: :nullify }
      t.string :source, null: false
      t.string :language, null: false
      t.string :persona
      t.string :outcome, null: false
      t.float :seconds, null: false
      t.text :expected
      t.text :truth
      t.text :note
      t.string :doubts, array: true, null: false, default: []
      t.jsonb :context, null: false, default: {}
      t.jsonb :telemetry, null: false, default: {}
      t.jsonb :answers, null: false, default: {}
      t.string :user_agent
      t.timestamps
      t.index :created_at
      t.index [ :player_id, :created_at ]
      t.index :doubts, using: :gin
    end
  end
end
