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

ActiveRecord::Schema[8.1].define(version: 2026_12_15_000001) do
  # These are extensions that must be enabled in order to support this database
  enable_extension "pg_catalog.plpgsql"

  create_table "km_maps", force: :cascade do |t|
    t.string "name", null: false
    t.string "slug", null: false
    t.string "video_mode", default: "proximity", null: false
    t.jsonb "map_data", default: {}, null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.integer "capacity"
    t.index ["slug"], name: "index_km_maps_on_slug", unique: true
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
    t.index ["username_key"], name: "index_km_players_on_username_key", unique: true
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
    t.index ["username_key"], name: "index_users_on_username_key", unique: true
  end
end
