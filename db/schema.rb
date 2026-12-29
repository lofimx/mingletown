# This file is auto-generated from the current state of the database. Instead
# of editing this file, please use the migrations feature of Active Record to
# incrementally modify your database, and then regenerate this schema definition.
#
# This file is the source Rails uses to define your schema when running `bin/rails
# db:schema:load`. When creating a new database, `bin/rails db:schema:load` tends to
# be faster and is potentially less error prone than running all of your
# migrations from scratch. Old migrations may fail to apply correctly if those
# migrations use external dependencies or application code.
#
# It's strongly recommended that you check this file into your version control system.

ActiveRecord::Schema[8.1].define(version: 2026_12_29_210000) do
  # These are extensions that must be enabled in order to support this database
  enable_extension "pg_catalog.plpgsql"

  create_table "active_storage_attachments", force: :cascade do |t|
    t.string "name", null: false
    t.string "record_type", null: false
    t.bigint "record_id", null: false
    t.bigint "blob_id", null: false
    t.datetime "created_at", null: false
    t.index ["blob_id"], name: "index_active_storage_attachments_on_blob_id"
    t.index ["record_type", "record_id", "name", "blob_id"], name: "index_active_storage_attachments_uniqueness", unique: true
  end

  create_table "active_storage_blobs", force: :cascade do |t|
    t.string "key", null: false
    t.string "filename", null: false
    t.string "content_type"
    t.text "metadata"
    t.string "service_name", null: false
    t.bigint "byte_size", null: false
    t.string "checksum"
    t.datetime "created_at", null: false
    t.index ["key"], name: "index_active_storage_blobs_on_key", unique: true
  end

  create_table "active_storage_variant_records", force: :cascade do |t|
    t.bigint "blob_id", null: false
    t.string "variation_digest", null: false
    t.index ["blob_id", "variation_digest"], name: "index_active_storage_variant_records_uniqueness", unique: true
  end

  create_table "dm_call_threads", force: :cascade do |t|
    t.string "token", null: false
    t.string "map_slug", null: false
    t.jsonb "participants", default: [], null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["token"], name: "index_dm_call_threads_on_token", unique: true
  end

  create_table "dm_chat_messages", force: :cascade do |t|
    t.string "room_key", null: false
    t.string "author", null: false
    t.string "author_key", null: false
    t.text "body", null: false
    t.jsonb "mentions", default: [], null: false
    t.datetime "created_at", null: false
    t.index ["room_key", "id"], name: "index_dm_chat_messages_on_room_key_and_id"
  end

  create_table "dm_chat_reads", force: :cascade do |t|
    t.string "reader_key", null: false
    t.string "room_key", null: false
    t.bigint "last_read_id", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["reader_key", "room_key"], name: "index_dm_chat_reads_on_reader_key_and_room_key", unique: true
  end

  create_table "dm_dm_locks", force: :cascade do |t|
    t.string "username_key", null: false
    t.string "lock_digest", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["username_key"], name: "index_dm_dm_locks_on_username_key", unique: true
  end

  create_table "dm_inventory_items", force: :cascade do |t|
    t.bigint "player_id", null: false
    t.string "item", null: false
    t.datetime "created_at", null: false
    t.index ["player_id", "item"], name: "index_dm_inventory_items_on_player_id_and_item", unique: true
  end

  create_table "dm_maps", force: :cascade do |t|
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
    t.index ["space_id", "slug"], name: "index_dm_maps_on_space_id_and_slug", unique: true
  end

  create_table "dm_moderators", force: :cascade do |t|
    t.string "username", null: false
    t.string "username_key", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["username_key"], name: "index_dm_moderators_on_username_key", unique: true
  end

  create_table "dm_opened_containers", force: :cascade do |t|
    t.bigint "map_id", null: false
    t.integer "x", null: false
    t.integer "z", null: false
    t.datetime "opened_at", null: false
    t.index ["map_id", "x", "z"], name: "index_dm_opened_containers_on_map_id_and_x_and_z", unique: true
  end

  create_table "dm_players", force: :cascade do |t|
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
    t.index ["map_id"], name: "index_dm_players_on_map_id"
    t.index ["username_key"], name: "index_dm_players_on_username_key", unique: true
  end

  create_table "dm_sign_notes", force: :cascade do |t|
    t.bigint "map_id", null: false
    t.integer "x", null: false
    t.integer "z", null: false
    t.text "text", default: "", null: false
    t.string "author", null: false
    t.string "author_key", null: false
    t.datetime "created_at", null: false
    t.index ["map_id", "x", "z", "id"], name: "index_dm_sign_notes_on_map_id_and_x_and_z_and_id"
  end

  create_table "dm_space_passes", force: :cascade do |t|
    t.bigint "space_id", null: false
    t.string "username_key", null: false
    t.integer "password_version", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["space_id", "username_key"], name: "index_dm_space_passes_on_space_id_and_username_key", unique: true
  end

  create_table "dm_space_roles", force: :cascade do |t|
    t.bigint "space_id", null: false
    t.string "username", null: false
    t.string "username_key", null: false
    t.string "role", null: false
    t.string "bound_token"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["space_id", "username_key"], name: "index_dm_space_roles_on_space_id_and_username_key", unique: true
    t.index ["username_key"], name: "index_dm_space_roles_on_username_key"
  end

  create_table "dm_spaces", force: :cascade do |t|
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
    t.index ["created_by_key"], name: "index_dm_spaces_on_created_by_key"
    t.index ["slug"], name: "index_dm_spaces_on_slug", unique: true
    t.index ["town"], name: "index_dm_spaces_on_town", unique: true, where: "town"
  end

  create_table "dm_treasure_rolls", force: :cascade do |t|
    t.string "username_key", null: false
    t.bigint "map_id", null: false
    t.integer "x", null: false
    t.integer "z", null: false
    t.datetime "rolled_at", null: false
    t.index ["username_key", "map_id", "x", "z"], name: "index_dm_treasure_rolls_on_username_key_and_map_id_and_x_and_z", unique: true
  end

  create_table "dm_wads", force: :cascade do |t|
    t.bigint "space_id", null: false
    t.string "name", null: false
    t.string "kind", null: false
    t.jsonb "maps", default: [], null: false
    t.string "uploaded_by", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["space_id"], name: "index_dm_wads_on_space_id"
  end

  create_table "km_call_threads", force: :cascade do |t|
    t.string "token", null: false
    t.string "map_slug", null: false
    t.jsonb "participants", default: [], null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["token"], name: "index_km_call_threads_on_token", unique: true
  end

  create_table "km_chat_messages", force: :cascade do |t|
    t.string "room_key", null: false
    t.string "author", null: false
    t.string "author_key", null: false
    t.text "body", null: false
    t.jsonb "mentions", default: [], null: false
    t.datetime "created_at", null: false
    t.index ["room_key", "id"], name: "index_km_chat_messages_on_room_key_and_id"
  end

  create_table "km_chat_reads", force: :cascade do |t|
    t.string "reader_key", null: false
    t.string "room_key", null: false
    t.bigint "last_read_id", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["reader_key", "room_key"], name: "index_km_chat_reads_on_reader_key_and_room_key", unique: true
  end

  create_table "km_dm_locks", force: :cascade do |t|
    t.string "username_key", null: false
    t.string "lock_digest", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["username_key"], name: "index_km_dm_locks_on_username_key", unique: true
  end

  create_table "km_inventory_items", force: :cascade do |t|
    t.bigint "player_id", null: false
    t.string "item", null: false
    t.datetime "created_at", null: false
    t.index ["player_id", "item"], name: "index_km_inventory_items_on_player_id_and_item", unique: true
  end

  create_table "km_maps", force: :cascade do |t|
    t.string "name", null: false
    t.string "slug", null: false
    t.string "video_mode", default: "proximity", null: false
    t.jsonb "map_data", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.integer "capacity"
    t.datetime "deleted_at"
    t.integer "lock_version", default: 0, null: false
    t.bigint "space_id", null: false
    t.index ["deleted_at"], name: "index_km_maps_on_deleted_at"
    t.index ["space_id", "slug"], name: "index_km_maps_on_space_id_and_slug", unique: true
    t.index ["space_id"], name: "index_km_maps_on_space_id"
  end

  create_table "km_moderators", force: :cascade do |t|
    t.string "username", null: false
    t.string "username_key", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["username_key"], name: "index_km_moderators_on_username_key", unique: true
  end

  create_table "km_opened_containers", force: :cascade do |t|
    t.bigint "map_id", null: false
    t.integer "x", null: false
    t.integer "z", null: false
    t.datetime "opened_at", null: false
    t.index ["map_id", "x", "z"], name: "index_km_opened_containers_on_map_id_and_x_and_z", unique: true
  end

  create_table "km_players", force: :cascade do |t|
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
    t.index ["username_key"], name: "index_km_players_on_username_key", unique: true
  end

  create_table "km_sign_notes", force: :cascade do |t|
    t.bigint "map_id", null: false
    t.integer "x", null: false
    t.integer "z", null: false
    t.text "text", default: "", null: false
    t.string "author", null: false
    t.string "author_key", null: false
    t.datetime "created_at", null: false
    t.index ["map_id", "x", "z", "id"], name: "index_km_sign_notes_on_map_id_and_x_and_z_and_id"
  end

  create_table "km_space_passes", force: :cascade do |t|
    t.bigint "space_id", null: false
    t.string "username_key", null: false
    t.integer "password_version", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["space_id", "username_key"], name: "index_km_space_passes_on_space_id_and_username_key", unique: true
  end

  create_table "km_space_roles", force: :cascade do |t|
    t.bigint "space_id", null: false
    t.string "username", null: false
    t.string "username_key", null: false
    t.string "role", null: false
    t.string "bound_token"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["space_id", "username_key"], name: "index_km_space_roles_on_space_id_and_username_key", unique: true
    t.index ["username_key"], name: "index_km_space_roles_on_username_key"
  end

  create_table "km_spaces", force: :cascade do |t|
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
    t.index ["created_by_key"], name: "index_km_spaces_on_created_by_key"
    t.index ["slug"], name: "index_km_spaces_on_slug", unique: true
    t.index ["town"], name: "index_km_spaces_on_town", unique: true, where: "town"
  end

  create_table "km_treasure_rolls", force: :cascade do |t|
    t.string "username_key", null: false
    t.bigint "map_id", null: false
    t.integer "x", null: false
    t.integer "z", null: false
    t.datetime "rolled_at", null: false
    t.index ["username_key", "map_id", "x", "z"], name: "index_km_treasure_rolls_on_username_key_and_map_id_and_x_and_z", unique: true
  end

  create_table "kt_call_threads", force: :cascade do |t|
    t.string "token", null: false
    t.string "map_slug", null: false
    t.jsonb "participants", default: [], null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["token"], name: "index_kt_call_threads_on_token", unique: true
  end

  create_table "kt_chat_messages", force: :cascade do |t|
    t.string "room_key", null: false
    t.string "author", null: false
    t.string "author_key", null: false
    t.text "body", null: false
    t.jsonb "mentions", default: [], null: false
    t.datetime "created_at", null: false
    t.index ["room_key", "id"], name: "index_kt_chat_messages_on_room_key_and_id"
  end

  create_table "kt_chat_reads", force: :cascade do |t|
    t.string "reader_key", null: false
    t.string "room_key", null: false
    t.bigint "last_read_id", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["reader_key", "room_key"], name: "index_kt_chat_reads_on_reader_key_and_room_key", unique: true
  end

  create_table "kt_dm_locks", force: :cascade do |t|
    t.string "username_key", null: false
    t.string "lock_digest", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["username_key"], name: "index_kt_dm_locks_on_username_key", unique: true
  end

  create_table "kt_inventory_items", force: :cascade do |t|
    t.bigint "player_id", null: false
    t.string "item", null: false
    t.datetime "created_at", null: false
    t.index ["player_id", "item"], name: "index_kt_inventory_items_on_player_id_and_item", unique: true
  end

  create_table "kt_maps", force: :cascade do |t|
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
    t.index ["space_id", "slug"], name: "index_kt_maps_on_space_id_and_slug", unique: true
  end

  create_table "kt_moderators", force: :cascade do |t|
    t.string "username", null: false
    t.string "username_key", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["username_key"], name: "index_kt_moderators_on_username_key", unique: true
  end

  create_table "kt_opened_containers", force: :cascade do |t|
    t.bigint "map_id", null: false
    t.integer "x", null: false
    t.integer "z", null: false
    t.datetime "opened_at", null: false
    t.index ["map_id", "x", "z"], name: "index_kt_opened_containers_on_map_id_and_x_and_z", unique: true
  end

  create_table "kt_players", force: :cascade do |t|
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
    t.index ["map_id"], name: "index_kt_players_on_map_id"
    t.index ["username_key"], name: "index_kt_players_on_username_key", unique: true
  end

  create_table "kt_sign_notes", force: :cascade do |t|
    t.bigint "map_id", null: false
    t.integer "x", null: false
    t.integer "z", null: false
    t.text "text", default: "", null: false
    t.string "author", null: false
    t.string "author_key", null: false
    t.datetime "created_at", null: false
    t.index ["map_id", "x", "z", "id"], name: "index_kt_sign_notes_on_map_id_and_x_and_z_and_id"
  end

  create_table "kt_space_passes", force: :cascade do |t|
    t.bigint "space_id", null: false
    t.string "username_key", null: false
    t.integer "password_version", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["space_id", "username_key"], name: "index_kt_space_passes_on_space_id_and_username_key", unique: true
  end

  create_table "kt_space_roles", force: :cascade do |t|
    t.bigint "space_id", null: false
    t.string "username", null: false
    t.string "username_key", null: false
    t.string "role", null: false
    t.string "bound_token"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["space_id", "username_key"], name: "index_kt_space_roles_on_space_id_and_username_key", unique: true
    t.index ["username_key"], name: "index_kt_space_roles_on_username_key"
  end

  create_table "kt_spaces", force: :cascade do |t|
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
    t.index ["created_by_key"], name: "index_kt_spaces_on_created_by_key"
    t.index ["slug"], name: "index_kt_spaces_on_slug", unique: true
    t.index ["town"], name: "index_kt_spaces_on_town", unique: true, where: "town"
  end

  create_table "kt_treasure_rolls", force: :cascade do |t|
    t.string "username_key", null: false
    t.bigint "map_id", null: false
    t.integer "x", null: false
    t.integer "z", null: false
    t.datetime "rolled_at", null: false
    t.index ["username_key", "map_id", "x", "z"], name: "index_kt_treasure_rolls_on_username_key_and_map_id_and_x_and_z", unique: true
  end

  create_table "pl_audio", force: :cascade do |t|
    t.string "digest", null: false
    t.string "model", null: false
    t.string "voice", default: "", null: false
    t.string "language", null: false
    t.string "content_type", null: false
    t.binary "data", null: false
    t.datetime "created_at", null: false
    t.index ["digest"], name: "index_pl_audio_on_digest", unique: true
  end

  create_table "pl_book_readings", force: :cascade do |t|
    t.bigint "player_id", null: false
    t.string "book", null: false
    t.integer "page", default: 0, null: false
    t.datetime "finished_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["player_id", "book"], name: "index_pl_book_readings_on_player_id_and_book", unique: true
  end

  create_table "pl_call_threads", force: :cascade do |t|
    t.string "token", null: false
    t.string "map_slug", null: false
    t.jsonb "participants", default: [], null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["token"], name: "index_pl_call_threads_on_token", unique: true
  end

  create_table "pl_castles", force: :cascade do |t|
    t.bigint "player_id", null: false
    t.jsonb "rooms", default: [], null: false
    t.datetime "won_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["player_id"], name: "index_pl_castles_on_player_id", unique: true
  end

  create_table "pl_chat_messages", force: :cascade do |t|
    t.string "room_key", null: false
    t.string "author", null: false
    t.string "author_key", null: false
    t.text "body", null: false
    t.jsonb "mentions", default: [], null: false
    t.datetime "created_at", null: false
    t.index ["room_key", "id"], name: "index_pl_chat_messages_on_room_key_and_id"
  end

  create_table "pl_chat_reads", force: :cascade do |t|
    t.string "reader_key", null: false
    t.string "room_key", null: false
    t.bigint "last_read_id", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["reader_key", "room_key"], name: "index_pl_chat_reads_on_reader_key_and_room_key", unique: true
  end

  create_table "pl_cloud_usage", force: :cascade do |t|
    t.date "month", null: false
    t.string "username_key", default: "", null: false
    t.string "service", null: false
    t.string "model", null: false
    t.integer "calls", default: 0, null: false
    t.integer "failures", default: 0, null: false
    t.integer "unpriced", default: 0, null: false
    t.bigint "prompt_tokens", default: 0, null: false
    t.bigint "cached_tokens", default: 0, null: false
    t.bigint "completion_tokens", default: 0, null: false
    t.float "seconds", default: 0.0, null: false
    t.decimal "cost", precision: 14, scale: 8, default: "0.0", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["month", "username_key", "service", "model"], name: "index_pl_cloud_usage_on_what_it_counts", unique: true
  end

  create_table "pl_conversations", force: :cascade do |t|
    t.bigint "player_id", null: false
    t.string "persona", null: false
    t.text "summary", default: "", null: false
    t.bigint "summarised_through_id"
    t.decimal "summary_cost", precision: 12, scale: 6, default: "0.0", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["player_id", "persona"], name: "index_pl_conversations_on_player_id_and_persona", unique: true
  end

  create_table "pl_deeds", force: :cascade do |t|
    t.bigint "player_id", null: false
    t.string "map_slug", null: false
    t.integer "x", null: false
    t.integer "z", null: false
    t.string "kind", null: false
    t.integer "wounds", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["player_id", "map_slug", "x", "z"], name: "index_pl_deeds_on_player_id_and_map_slug_and_x_and_z", unique: true
  end

  create_table "pl_dm_locks", force: :cascade do |t|
    t.string "username_key", null: false
    t.string "lock_digest", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["username_key"], name: "index_pl_dm_locks_on_username_key", unique: true
  end

  create_table "pl_drawings", force: :cascade do |t|
    t.bigint "player_id", null: false
    t.string "story", null: false
    t.binary "image"
    t.text "words"
    t.text "seen", null: false
    t.datetime "removed_at"
    t.string "removed_by"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["player_id", "story"], name: "index_pl_drawings_on_player_id_and_story", unique: true
    t.index ["story", "updated_at"], name: "index_pl_drawings_on_story_and_updated_at"
  end

  create_table "pl_hearings", force: :cascade do |t|
    t.bigint "player_id", null: false
    t.string "language", null: false
    t.string "engine", null: false
    t.float "seconds"
    t.decimal "cost", precision: 12, scale: 8, default: "0.0", null: false
    t.integer "ms"
    t.datetime "created_at", null: false
    t.text "text"
    t.jsonb "keyterms", default: [], null: false
    t.index ["created_at"], name: "index_pl_hearings_on_created_at"
    t.index ["player_id", "created_at"], name: "index_pl_hearings_on_player_id_and_created_at"
    t.index ["player_id"], name: "index_pl_hearings_on_player_id"
  end

  create_table "pl_inventory_items", force: :cascade do |t|
    t.bigint "player_id", null: false
    t.string "item", null: false
    t.datetime "created_at", null: false
    t.index ["player_id", "item"], name: "index_pl_inventory_items_on_player_id_and_item", unique: true
  end

  create_table "pl_maps", force: :cascade do |t|
    t.bigint "space_id", null: false
    t.string "slug", null: false
    t.string "name", null: false
    t.string "video_mode", default: "explicit", null: false
    t.integer "capacity"
    t.jsonb "map_data", default: {}, null: false
    t.datetime "deleted_at"
    t.integer "lock_version", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["space_id", "slug"], name: "index_pl_maps_on_space_id_and_slug", unique: true
  end

  create_table "pl_merveilles", force: :cascade do |t|
    t.bigint "player_id", null: false
    t.string "kind", null: false
    t.integer "count", default: 1, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["player_id", "kind"], name: "index_pl_merveilles_on_player_id_and_kind", unique: true
  end

  create_table "pl_model_choices", force: :cascade do |t|
    t.string "use", null: false
    t.string "model", null: false
    t.string "chosen_by"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["use"], name: "index_pl_model_choices_on_use", unique: true
  end

  create_table "pl_moderators", force: :cascade do |t|
    t.string "username", null: false
    t.string "username_key", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["username_key"], name: "index_pl_moderators_on_username_key", unique: true
  end

  create_table "pl_opened_containers", force: :cascade do |t|
    t.bigint "map_id", null: false
    t.integer "x", null: false
    t.integer "z", null: false
    t.datetime "opened_at", null: false
    t.index ["map_id", "x", "z"], name: "index_pl_opened_containers_on_map_id_and_x_and_z", unique: true
  end

  create_table "pl_players", force: :cascade do |t|
    t.string "username", null: false
    t.string "username_key", null: false
    t.string "character"
    t.bigint "map_id"
    t.float "x"
    t.float "z"
    t.float "facing", default: 0.0, null: false
    t.integer "coins", default: 0, null: false
    t.jsonb "treasure_turns", default: {}, null: false
    t.datetime "combat_on_at"
    t.integer "hearts", default: 5, null: false
    t.datetime "last_hit_at"
    t.datetime "last_attack_at"
    t.string "wielding"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.jsonb "waking_spot"
    t.jsonb "dream_spot"
    t.string "refuge"
    t.string "companion"
    t.string "host_key"
    t.jsonb "outfit"
    t.index ["map_id"], name: "index_pl_players_on_map_id"
    t.index ["username_key"], name: "index_pl_players_on_username_key", unique: true
  end

  create_table "pl_quest_states", force: :cascade do |t|
    t.bigint "player_id", null: false
    t.string "quest", null: false
    t.integer "step", default: 0, null: false
    t.datetime "done_at"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["player_id", "quest"], name: "index_pl_quest_states_on_player_id_and_quest", unique: true
  end

  create_table "pl_recordings", force: :cascade do |t|
    t.bigint "player_id", null: false
    t.bigint "hearing_id"
    t.string "source", null: false
    t.string "language", null: false
    t.string "persona"
    t.string "outcome", null: false
    t.float "seconds", null: false
    t.text "expected"
    t.text "truth"
    t.text "note"
    t.string "doubts", default: [], null: false, array: true
    t.jsonb "context", default: {}, null: false
    t.jsonb "telemetry", default: {}, null: false
    t.jsonb "answers", default: {}, null: false
    t.string "user_agent"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["created_at"], name: "index_pl_recordings_on_created_at"
    t.index ["doubts"], name: "index_pl_recordings_on_doubts", using: :gin
    t.index ["hearing_id"], name: "index_pl_recordings_on_hearing_id"
    t.index ["player_id", "created_at"], name: "index_pl_recordings_on_player_id_and_created_at"
  end

  create_table "pl_rides", force: :cascade do |t|
    t.bigint "player_id", null: false
    t.string "to_slug", null: false
    t.integer "arrive_x", null: false
    t.integer "arrive_z", null: false
    t.float "progress", default: 0.0, null: false
    t.datetime "reported_at", null: false
    t.string "speed", default: "normal", null: false
    t.boolean "reclined", default: false, null: false
    t.boolean "asleep", default: false, null: false
    t.string "meal"
    t.string "snack"
    t.string "merveille"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["player_id"], name: "index_pl_rides_on_player_id", unique: true
  end

  create_table "pl_sign_notes", force: :cascade do |t|
    t.bigint "map_id", null: false
    t.integer "x", null: false
    t.integer "z", null: false
    t.text "text", default: "", null: false
    t.string "author", null: false
    t.string "author_key", null: false
    t.datetime "created_at", null: false
    t.index ["map_id", "x", "z", "id"], name: "index_pl_sign_notes_on_map_id_and_x_and_z_and_id"
  end

  create_table "pl_space_passes", force: :cascade do |t|
    t.bigint "space_id", null: false
    t.string "username_key", null: false
    t.integer "password_version", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["space_id", "username_key"], name: "index_pl_space_passes_on_space_id_and_username_key", unique: true
  end

  create_table "pl_space_roles", force: :cascade do |t|
    t.bigint "space_id", null: false
    t.string "username", null: false
    t.string "username_key", null: false
    t.string "role", null: false
    t.string "bound_token"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["space_id", "username_key"], name: "index_pl_space_roles_on_space_id_and_username_key", unique: true
    t.index ["username_key"], name: "index_pl_space_roles_on_username_key"
  end

  create_table "pl_spaces", force: :cascade do |t|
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
    t.boolean "combat_allowed", default: false, null: false
    t.datetime "deleted_at"
    t.integer "lock_version", default: 0, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["created_by_key"], name: "index_pl_spaces_on_created_by_key"
    t.index ["slug"], name: "index_pl_spaces_on_slug", unique: true
    t.index ["town"], name: "index_pl_spaces_on_town", unique: true, where: "town"
  end

  create_table "pl_speech_clips", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "language", null: false
    t.text "transcript", null: false
    t.string "speaker", null: false
    t.datetime "consented_at", null: false
    t.float "seconds", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "fluency", default: "learner", null: false
    t.text "meant"
    t.string "accent", limit: 10
    t.index ["language", "created_at"], name: "index_pl_speech_clips_on_language_and_created_at"
    t.index ["user_id"], name: "index_pl_speech_clips_on_user_id"
  end

  create_table "pl_speech_ratings", force: :cascade do |t|
    t.bigint "user_id", null: false
    t.string "language", null: false
    t.text "text", null: false
    t.string "engine", null: false
    t.string "voice", default: "", null: false
    t.string "feed", null: false
    t.integer "score", null: false
    t.datetime "created_at", null: false
    t.index ["language", "engine", "voice"], name: "index_pl_speech_ratings_on_language_and_engine_and_voice"
    t.index ["user_id"], name: "index_pl_speech_ratings_on_user_id"
  end

  create_table "pl_stored_items", force: :cascade do |t|
    t.bigint "player_id", null: false
    t.string "place", null: false
    t.string "item", null: false
    t.integer "count", default: 1, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["player_id", "place", "item"], name: "index_pl_stored_items_on_player_id_and_place_and_item", unique: true
  end

  create_table "pl_treasure_rolls", force: :cascade do |t|
    t.string "username_key", null: false
    t.bigint "map_id", null: false
    t.integer "x", null: false
    t.integer "z", null: false
    t.datetime "rolled_at", null: false
    t.index ["username_key", "map_id", "x", "z"], name: "index_pl_treasure_rolls_on_username_key_and_map_id_and_x_and_z", unique: true
  end

  create_table "pl_utterances", force: :cascade do |t|
    t.bigint "conversation_id", null: false
    t.string "speaker", null: false
    t.string "language", null: false
    t.text "text", null: false
    t.jsonb "tokens", default: [], null: false
    t.string "gesture"
    t.jsonb "events", default: [], null: false
    t.string "status", default: "ok", null: false
    t.string "model"
    t.integer "prompt_tokens"
    t.integer "completion_tokens"
    t.decimal "cost", precision: 12, scale: 6
    t.integer "ms"
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["conversation_id"], name: "index_pl_utterances_on_conversation_id"
    t.index ["created_at"], name: "index_pl_utterances_on_created_at"
  end

  create_table "pl_vocab", force: :cascade do |t|
    t.bigint "player_id", null: false
    t.string "language", null: false
    t.string "lemma", null: false
    t.string "gloss"
    t.integer "seen", default: 0, null: false
    t.integer "glossed", default: 0, null: false
    t.integer "produced", default: 0, null: false
    t.string "source"
    t.datetime "first_seen_at", null: false
    t.datetime "last_seen_at", null: false
    t.string "reading", limit: 120
    t.index ["player_id", "language", "lemma"], name: "index_pl_vocab_on_player_id_and_language_and_lemma", unique: true
  end

  create_table "presences", force: :cascade do |t|
    t.string "username", null: false
    t.string "username_key", null: false
    t.string "token", null: false
    t.string "world"
    t.string "location"
    t.datetime "last_seen_at", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["username_key"], name: "index_presences_on_username_key", unique: true
    t.index ["world", "location"], name: "index_presences_on_world_and_location"
  end

  create_table "users", force: :cascade do |t|
    t.string "username", null: false
    t.string "username_key", null: false
    t.string "password_digest", null: false
    t.boolean "admin", default: false, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.string "email"
    t.datetime "email_verified_at"
    t.index ["username_key"], name: "index_users_on_username_key", unique: true
  end

  add_foreign_key "active_storage_attachments", "active_storage_blobs", column: "blob_id"
  add_foreign_key "active_storage_variant_records", "active_storage_blobs", column: "blob_id"
  add_foreign_key "dm_inventory_items", "dm_players", column: "player_id", on_delete: :cascade
  add_foreign_key "dm_maps", "dm_spaces", column: "space_id"
  add_foreign_key "dm_opened_containers", "dm_maps", column: "map_id"
  add_foreign_key "dm_players", "dm_maps", column: "map_id", on_delete: :nullify
  add_foreign_key "dm_sign_notes", "dm_maps", column: "map_id"
  add_foreign_key "dm_space_passes", "dm_spaces", column: "space_id"
  add_foreign_key "dm_space_roles", "dm_spaces", column: "space_id"
  add_foreign_key "dm_treasure_rolls", "dm_maps", column: "map_id"
  add_foreign_key "dm_wads", "dm_spaces", column: "space_id"
  add_foreign_key "km_inventory_items", "km_players", column: "player_id", on_delete: :cascade
  add_foreign_key "km_maps", "km_spaces", column: "space_id"
  add_foreign_key "km_opened_containers", "km_maps", column: "map_id"
  add_foreign_key "km_sign_notes", "km_maps", column: "map_id"
  add_foreign_key "km_space_passes", "km_spaces", column: "space_id"
  add_foreign_key "km_space_roles", "km_spaces", column: "space_id"
  add_foreign_key "km_treasure_rolls", "km_maps", column: "map_id"
  add_foreign_key "kt_inventory_items", "kt_players", column: "player_id", on_delete: :cascade
  add_foreign_key "kt_maps", "kt_spaces", column: "space_id"
  add_foreign_key "kt_opened_containers", "kt_maps", column: "map_id"
  add_foreign_key "kt_players", "kt_maps", column: "map_id", on_delete: :nullify
  add_foreign_key "kt_sign_notes", "kt_maps", column: "map_id"
  add_foreign_key "kt_space_passes", "kt_spaces", column: "space_id"
  add_foreign_key "kt_space_roles", "kt_spaces", column: "space_id"
  add_foreign_key "kt_treasure_rolls", "kt_maps", column: "map_id"
  add_foreign_key "pl_book_readings", "pl_players", column: "player_id", on_delete: :cascade
  add_foreign_key "pl_castles", "pl_players", column: "player_id", on_delete: :cascade
  add_foreign_key "pl_conversations", "pl_players", column: "player_id"
  add_foreign_key "pl_deeds", "pl_players", column: "player_id", on_delete: :cascade
  add_foreign_key "pl_drawings", "pl_players", column: "player_id", on_delete: :cascade
  add_foreign_key "pl_hearings", "pl_players", column: "player_id"
  add_foreign_key "pl_inventory_items", "pl_players", column: "player_id", on_delete: :cascade
  add_foreign_key "pl_maps", "pl_spaces", column: "space_id"
  add_foreign_key "pl_merveilles", "pl_players", column: "player_id", on_delete: :cascade
  add_foreign_key "pl_opened_containers", "pl_maps", column: "map_id"
  add_foreign_key "pl_players", "pl_maps", column: "map_id", on_delete: :nullify
  add_foreign_key "pl_quest_states", "pl_players", column: "player_id"
  add_foreign_key "pl_recordings", "pl_hearings", column: "hearing_id", on_delete: :nullify
  add_foreign_key "pl_recordings", "pl_players", column: "player_id", on_delete: :cascade
  add_foreign_key "pl_rides", "pl_players", column: "player_id", on_delete: :cascade
  add_foreign_key "pl_sign_notes", "pl_maps", column: "map_id"
  add_foreign_key "pl_space_passes", "pl_spaces", column: "space_id"
  add_foreign_key "pl_space_roles", "pl_spaces", column: "space_id"
  add_foreign_key "pl_speech_clips", "users"
  add_foreign_key "pl_speech_ratings", "users"
  add_foreign_key "pl_stored_items", "pl_players", column: "player_id", on_delete: :cascade
  add_foreign_key "pl_treasure_rolls", "pl_maps", column: "map_id"
  add_foreign_key "pl_utterances", "pl_conversations", column: "conversation_id"
  add_foreign_key "pl_vocab", "pl_players", column: "player_id"
end
