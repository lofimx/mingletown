# The Pali world itself: its space (one, the seed space, for now), maps,
# players' profiles, chat and calls. The same shapes as the other worlds'
# tables, since the framework's concerns use them all (containers, signs and
# inventories included, though the skeleton has no containers yet).
class CreatePlWorldTables < ActiveRecord::Migration[8.1]
  def change
    create_table :pl_spaces do |t|
      t.string :name, null: false
      t.string :slug, null: false, index: { unique: true }
      t.string :visibility, null: false, default: "public"
      t.string :access, null: false, default: "members"
      t.string :password_digest
      t.integer :password_version, null: false, default: 0
      t.bigint :home_map_id
      t.string :created_by
      t.string :created_by_key, index: true
      t.boolean :town, null: false, default: false
      t.boolean :combat_allowed, null: false, default: false
      t.datetime :deleted_at
      t.integer :lock_version, null: false, default: 0
      t.timestamps
    end
    add_index :pl_spaces, :town, unique: true, where: "town"

    create_table :pl_maps do |t|
      t.references :space, null: false, foreign_key: { to_table: :pl_spaces }, index: false
      t.string :slug, null: false
      t.string :name, null: false
      t.string :video_mode, null: false, default: "explicit"
      t.integer :capacity
      t.jsonb :map_data, null: false, default: {}
      t.datetime :deleted_at
      t.integer :lock_version, null: false, default: 0
      t.timestamps
    end
    add_index :pl_maps, [ :space_id, :slug ], unique: true

    create_table :pl_space_roles do |t|
      t.references :space, null: false, foreign_key: { to_table: :pl_spaces }, index: false
      t.string :username, null: false
      t.string :username_key, null: false, index: true
      t.string :role, null: false
      t.string :bound_token
      t.timestamps
    end
    add_index :pl_space_roles, [ :space_id, :username_key ], unique: true

    create_table :pl_space_passes do |t|
      t.references :space, null: false, foreign_key: { to_table: :pl_spaces }, index: false
      t.string :username_key, null: false
      t.integer :password_version, null: false
      t.timestamps
    end
    add_index :pl_space_passes, [ :space_id, :username_key ], unique: true

    create_table :pl_moderators do |t|
      t.string :username, null: false
      t.string :username_key, null: false, index: { unique: true }
      t.timestamps
    end

    create_table :pl_players do |t|
      t.string :username, null: false
      t.string :username_key, null: false, index: { unique: true }
      t.string :character
      t.references :map, foreign_key: { to_table: :pl_maps, on_delete: :nullify }
      t.float :x
      t.float :z
      t.float :facing, null: false, default: 0.0
      t.integer :coins, null: false, default: 0
      t.jsonb :treasure_turns, null: false, default: {}
      t.datetime :combat_on_at
      t.integer :hearts, null: false, default: 5
      t.datetime :last_hit_at
      t.datetime :last_attack_at
      t.string :wielding
      t.timestamps
    end

    create_table :pl_inventory_items do |t|
      t.references :player, null: false, foreign_key: { to_table: :pl_players, on_delete: :cascade }, index: false
      t.string :item, null: false
      t.datetime :created_at, null: false
    end
    add_index :pl_inventory_items, [ :player_id, :item ], unique: true

    create_table :pl_chat_messages do |t|
      t.string :room_key, null: false
      t.string :author, null: false
      t.string :author_key, null: false
      t.text :body, null: false
      t.jsonb :mentions, null: false, default: []
      t.datetime :created_at, null: false
    end
    add_index :pl_chat_messages, [ :room_key, :id ]

    create_table :pl_chat_reads do |t|
      t.string :reader_key, null: false
      t.string :room_key, null: false
      t.bigint :last_read_id, null: false, default: 0
      t.timestamps
    end
    add_index :pl_chat_reads, [ :reader_key, :room_key ], unique: true

    create_table :pl_dm_locks do |t|
      t.string :username_key, null: false, index: { unique: true }
      t.string :lock_digest, null: false
      t.timestamps
    end

    create_table :pl_call_threads do |t|
      t.string :token, null: false, index: { unique: true }
      t.string :map_slug, null: false
      t.jsonb :participants, null: false, default: []
      t.timestamps
    end

    create_table :pl_sign_notes do |t|
      t.references :map, null: false, foreign_key: { to_table: :pl_maps }, index: false
      t.integer :x, null: false
      t.integer :z, null: false
      t.text :text, null: false, default: ""
      t.string :author, null: false
      t.string :author_key, null: false
      t.datetime :created_at, null: false
    end
    add_index :pl_sign_notes, [ :map_id, :x, :z, :id ]

    create_table :pl_opened_containers do |t|
      t.references :map, null: false, foreign_key: { to_table: :pl_maps }, index: false
      t.integer :x, null: false
      t.integer :z, null: false
      t.datetime :opened_at, null: false
    end
    add_index :pl_opened_containers, [ :map_id, :x, :z ], unique: true

    create_table :pl_treasure_rolls do |t|
      t.string :username_key, null: false
      t.references :map, null: false, foreign_key: { to_table: :pl_maps }, index: false
      t.integer :x, null: false
      t.integer :z, null: false
      t.datetime :rolled_at, null: false
    end
    add_index :pl_treasure_rolls, [ :username_key, :map_id, :x, :z ], unique: true
  end
end
