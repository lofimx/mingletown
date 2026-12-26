# Capharnaüm (plans/2026-12-25-insomnia-capharnaum.md): the models an admin
# chose over the configured ones, and the drawings hung in the bookshop.
class AddCapharnaumToPali < ActiveRecord::Migration[8.1]
  def change
    create_table :pl_model_choices do |t|
      t.string :use, null: false, index: { unique: true }
      t.string :model, null: false
      t.string :chosen_by
      t.timestamps
    end

    create_table :pl_drawings do |t|
      t.references :player, null: false, foreign_key: { to_table: :pl_players, on_delete: :cascade }, index: false
      t.string :story, null: false
      t.binary :image            # a PNG, or none: described in words instead
      t.text :words
      t.text :seen, null: false  # what the checker saw, in English: the picture's text alternative
      t.datetime :removed_at
      t.string :removed_by
      t.timestamps
      t.index [ :player_id, :story ], unique: true
      t.index [ :story, :updated_at ]
    end
  end
end
