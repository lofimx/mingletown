# The learner model and quests (plans/2026-12-24-pali-first-pass.md, phase 6):
# every word (lemma) a player has met in each language, how often they've
# seen it, looked it up and used it themselves, and where they first met it;
# and how far each player is through each quest.
class CreatePlLearningTables < ActiveRecord::Migration[8.1]
  def change
    create_table :pl_vocab do |t|
      t.references :player, null: false, foreign_key: { to_table: :pl_players }, index: false
      t.string :language, null: false
      t.string :lemma, null: false
      t.string :gloss
      t.integer :seen, null: false, default: 0
      t.integer :glossed, null: false, default: 0
      t.integer :produced, null: false, default: 0
      t.string :source # the persona they first met it from
      t.datetime :first_seen_at, null: false
      t.datetime :last_seen_at, null: false
    end
    add_index :pl_vocab, [ :player_id, :language, :lemma ], unique: true

    create_table :pl_quest_states do |t|
      t.references :player, null: false, foreign_key: { to_table: :pl_players }, index: false
      t.string :quest, null: false
      t.integer :step, null: false, default: 0 # the next step to do; steps.size once done
      t.datetime :done_at
      t.timestamps
    end
    add_index :pl_quest_states, [ :player_id, :quest ], unique: true
  end
end
