# Weapons and inventory (plans/2026-12-19-3-weapons-and-inventory.md), for
# both worlds: what each player has found and kept, and what they hold.
class AddWeaponsAndInventory < ActiveRecord::Migration[8.1]
  def change
    %w[ km kt ].each do |w|
      add_column :"#{w}_players", :wielding, :string  # a Framework::Weapons kind, or nil: bare hands

      # One of each item a player has kept (Framework::Weapons kinds, for now).
      create_table :"#{w}_inventory_items" do |t|
        t.references :player, null: false, foreign_key: { to_table: :"#{w}_players", on_delete: :cascade }, index: false
        t.string :item, null: false
        t.datetime :created_at, null: false
        t.index [ :player_id, :item ], unique: true
      end
    end
  end
end
