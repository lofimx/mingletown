# The action and combat buttons (plans/2026-12-19-2-action-button.md), for
# both worlds: containers that open and pay coins, notes on signs, and opt-in
# combat.
class AddActionsAndCombat < ActiveRecord::Migration[8.1]
  def change
    %w[ km kt ].each do |w|
      change_table :"#{w}_players", bulk: true do |t|
        t.integer :coins, null: false, default: 0
        t.jsonb :treasure_turns, null: false, default: {}  # {kind => next ALttP slot}
        t.datetime :combat_on_at                             # nil: not up for a fight
        t.integer :hearts, null: false, default: 5
        t.datetime :last_hit_at
        t.datetime :last_attack_at
      end

      add_column :"#{w}_spaces", :combat_allowed, :boolean, null: false, default: false

      # A container's open state, shared by everyone on the map.
      create_table :"#{w}_opened_containers" do |t|
        t.references :map, null: false, foreign_key: { to_table: :"#{w}_maps" }, index: false
        t.integer :x, null: false
        t.integer :z, null: false
        t.datetime :opened_at, null: false
        t.index [ :map_id, :x, :z ], unique: true
      end

      # When each name last rolled for treasure in each container.
      create_table :"#{w}_treasure_rolls" do |t|
        t.string :username_key, null: false
        t.references :map, null: false, foreign_key: { to_table: :"#{w}_maps" }, index: false
        t.integer :x, null: false
        t.integer :z, null: false
        t.datetime :rolled_at, null: false
        t.index [ :username_key, :map_id, :x, :z ], unique: true
      end

      # Notes on dynamic signs: the newest per cell is what the sign says.
      create_table :"#{w}_sign_notes" do |t|
        t.references :map, null: false, foreign_key: { to_table: :"#{w}_maps" }, index: false
        t.integer :x, null: false
        t.integer :z, null: false
        t.text :text, null: false, default: ""
        t.string :author, null: false
        t.string :author_key, null: false
        t.datetime :created_at, null: false
        t.index [ :map_id, :x, :z, :id ]
      end
    end
  end
end
