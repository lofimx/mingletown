# The Doom world's tables (plans/2026-12-22-2-doom-world.md): the same as
# Kenney Tiny's (kt_*), with a dm_ prefix, plus dm_wads: the WADs uploaded to
# a space, each file kept by ActiveStorage on the local disk.
class CreateDmTables < ActiveRecord::Migration[8.1]
  def change
    create_table :dm_call_threads do |t|
      t.string "token", null: false
      t.string "map_slug", null: false
      t.jsonb "participants", default: [], null: false
      t.datetime "created_at", null: false
      t.datetime "updated_at", null: false
      t.index [ "token" ], unique: true
    end

    create_table :dm_chat_messages do |t|
      t.string "room_key", null: false
      t.string "author", null: false
      t.string "author_key", null: false
      t.text "body", null: false
      t.jsonb "mentions", default: [], null: false
      t.datetime "created_at", null: false
      t.index [ "room_key", "id" ]
    end

    create_table :dm_chat_reads do |t|
      t.string "reader_key", null: false
      t.string "room_key", null: false
      t.bigint "last_read_id", default: 0, null: false
      t.datetime "created_at", null: false
      t.datetime "updated_at", null: false
      t.index [ "reader_key", "room_key" ], unique: true
    end

    create_table :dm_dm_locks do |t|
      t.string "username_key", null: false
      t.string "lock_digest", null: false
      t.datetime "created_at", null: false
      t.datetime "updated_at", null: false
      t.index [ "username_key" ], unique: true
    end

    create_table :dm_inventory_items do |t|
      t.bigint "player_id", null: false
      t.string "item", null: false
      t.datetime "created_at", null: false
      t.index [ "player_id", "item" ], unique: true
    end

    create_table :dm_maps do |t|
      t.bigint "space_id", null: false
      t.string "slug", null: false
      t.string "name", null: false
      t.string "video_mode", default: "proximity", null: false
      t.integer "capacity"
      t.jsonb "map_data", default: {}, null: false
      t.datetime "deleted_at"
      t.integer "lock_version", default: 0, null: false
      t.datetime "created_at", null: false
      t.datetime "updated_at", null: false
      t.index [ "space_id", "slug" ], unique: true
    end

    create_table :dm_moderators do |t|
      t.string "username", null: false
      t.string "username_key", null: false
      t.datetime "created_at", null: false
      t.datetime "updated_at", null: false
      t.index [ "username_key" ], unique: true
    end

    create_table :dm_opened_containers do |t|
      t.bigint "map_id", null: false
      t.integer "x", null: false
      t.integer "z", null: false
      t.datetime "opened_at", null: false
      t.index [ "map_id", "x", "z" ], unique: true
    end

    create_table :dm_players do |t|
      t.string "username", null: false
      t.string "username_key", null: false
      t.string "character"
      t.bigint "map_id"
      t.float "x"
      t.float "z"
      t.float "facing", default: 0.0, null: false
      t.datetime "created_at", null: false
      t.datetime "updated_at", null: false
      t.integer "coins", default: 0, null: false
      t.jsonb "treasure_turns", default: {}, null: false
      t.datetime "combat_on_at"
      t.integer "hearts", default: 5, null: false
      t.datetime "last_hit_at"
      t.datetime "last_attack_at"
      t.string "wielding"
      t.index [ "map_id" ]
      t.index [ "username_key" ], unique: true
    end

    create_table :dm_sign_notes do |t|
      t.bigint "map_id", null: false
      t.integer "x", null: false
      t.integer "z", null: false
      t.text "text", default: "", null: false
      t.string "author", null: false
      t.string "author_key", null: false
      t.datetime "created_at", null: false
      t.index [ "map_id", "x", "z", "id" ]
    end

    create_table :dm_space_passes do |t|
      t.bigint "space_id", null: false
      t.string "username_key", null: false
      t.integer "password_version", null: false
      t.datetime "created_at", null: false
      t.datetime "updated_at", null: false
      t.index [ "space_id", "username_key" ], unique: true
    end

    create_table :dm_space_roles do |t|
      t.bigint "space_id", null: false
      t.string "username", null: false
      t.string "username_key", null: false
      t.string "role", null: false
      t.string "bound_token"
      t.datetime "created_at", null: false
      t.datetime "updated_at", null: false
      t.index [ "space_id", "username_key" ], unique: true
      t.index [ "username_key" ]
    end

    create_table :dm_spaces do |t|
      t.string "name", null: false
      t.string "slug", null: false
      t.string "visibility", default: "public", null: false
      t.string "access", default: "members", null: false
      t.string "password_digest"
      t.integer "password_version", default: 0, null: false
      t.bigint "home_map_id"
      t.string "created_by"
      t.string "created_by_key"
      t.boolean "town", default: false, null: false
      t.datetime "deleted_at"
      t.integer "lock_version", default: 0, null: false
      t.datetime "created_at", null: false
      t.datetime "updated_at", null: false
      t.boolean "combat_allowed", default: false, null: false
      t.index [ "created_by_key" ]
      t.index [ "slug" ], unique: true
      t.index [ "town" ], unique: true, where: "town"
    end

    create_table :dm_treasure_rolls do |t|
      t.string "username_key", null: false
      t.bigint "map_id", null: false
      t.integer "x", null: false
      t.integer "z", null: false
      t.datetime "rolled_at", null: false
      t.index [ "username_key", "map_id", "x", "z" ], unique: true
    end

    create_table :dm_wads do |t|
      t.bigint "space_id", null: false
      t.string "name", null: false
      t.string "kind", null: false
      t.jsonb "maps", default: [], null: false
      t.string "uploaded_by", null: false
      t.timestamps
      t.index [ "space_id" ]
    end

    add_foreign_key :dm_inventory_items, :dm_players, column: "player_id", on_delete: :cascade
    add_foreign_key :dm_maps, :dm_spaces, column: "space_id"
    add_foreign_key :dm_opened_containers, :dm_maps, column: "map_id"
    add_foreign_key :dm_players, :dm_maps, column: "map_id", on_delete: :nullify
    add_foreign_key :dm_sign_notes, :dm_maps, column: "map_id"
    add_foreign_key :dm_space_passes, :dm_spaces, column: "space_id"
    add_foreign_key :dm_space_roles, :dm_spaces, column: "space_id"
    add_foreign_key :dm_treasure_rolls, :dm_maps, column: "map_id"
    add_foreign_key :dm_wads, :dm_spaces, column: :space_id
  end
end
