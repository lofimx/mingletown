# Conversations with NPCs (plans/2026-12-24-pali-first-pass.md, phase 5):
# one per player and persona, holding a running summary of turns that have
# fallen out of the prompt's history; and every line said, by either side,
# with what the model reported (tokens, cost), for the daily cap, the
# monthly ceiling and the admin transcript view.
class CreatePlConversations < ActiveRecord::Migration[8.1]
  def change
    create_table :pl_conversations do |t|
      t.references :player, null: false, foreign_key: { to_table: :pl_players }, index: false
      t.string :persona, null: false
      t.text :summary, null: false, default: ""
      t.bigint :summarised_through_id # the last utterance folded into the summary
      t.decimal :summary_cost, precision: 12, scale: 6, null: false, default: 0 # what summarising has cost
      t.timestamps
    end
    add_index :pl_conversations, [ :player_id, :persona ], unique: true

    create_table :pl_utterances do |t|
      t.references :conversation, null: false, foreign_key: { to_table: :pl_conversations }
      t.string :speaker, null: false # learner | npc
      t.string :language, null: false
      t.text :text, null: false
      t.jsonb :tokens, null: false, default: []
      t.string :gesture
      t.jsonb :events, null: false, default: []
      t.string :status, null: false, default: "ok" # npc: ok | retried | fallback | tired
      t.string :model
      t.integer :prompt_tokens
      t.integer :completion_tokens
      t.decimal :cost, precision: 12, scale: 6
      t.integer :ms
      t.timestamps
    end
    add_index :pl_utterances, :created_at
  end
end
