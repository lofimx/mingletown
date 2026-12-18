# Kenney Tiny, the 2D world: spaces (each with maps, moderators and members),
# players' profiles, and chat. All kt_ tables; same shapes as Kenney Mini's.
class CreateKtTables < ActiveRecord::Migration[8.1]
  def change
    create_table :kt_spaces do |t|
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
      t.datetime :deleted_at
      t.integer :lock_version, null: false, default: 0
      t.timestamps
    end
    add_index :kt_spaces, :town, unique: true, where: "town"

    create_table :kt_maps do |t|
      t.references :space, null: false, foreign_key: { to_table: :kt_spaces }, index: false
      t.string :slug, null: false
      t.string :name, null: false
      t.string :video_mode, null: false, default: "proximity"
      t.integer :capacity
      t.jsonb :map_data, null: false, default: {}
      t.datetime :deleted_at
      t.integer :lock_version, null: false, default: 0
      t.timestamps
    end
    add_index :kt_maps, [ :space_id, :slug ], unique: true

    # Space moderators and members. An unclaimed name's entry is bound to the
    # browser session using it when it was added (bound_token = its presence token).
    create_table :kt_space_roles do |t|
      t.references :space, null: false, foreign_key: { to_table: :kt_spaces }, index: false
      t.string :username, null: false
      t.string :username_key, null: false, index: true
      t.string :role, null: false
      t.string :bound_token
      t.timestamps
    end
    add_index :kt_space_roles, [ :space_id, :username_key ], unique: true

    # Claimed names that entered a password-protected space's current password.
    create_table :kt_space_passes do |t|
      t.references :space, null: false, foreign_key: { to_table: :kt_spaces }, index: false
      t.string :username_key, null: false
      t.integer :password_version, null: false
      t.timestamps
    end
    add_index :kt_space_passes, [ :space_id, :username_key ], unique: true

    # World moderators (moderate every Kenney Tiny space).
    create_table :kt_moderators do |t|
      t.string :username, null: false
      t.string :username_key, null: false, index: { unique: true }
      t.timestamps
    end

    create_table :kt_players do |t|
      t.string :username, null: false
      t.string :username_key, null: false, index: { unique: true }
      t.string :character
      t.references :map, foreign_key: { to_table: :kt_maps, on_delete: :nullify }
      t.float :x
      t.float :z
      t.float :facing, null: false, default: 0.0
      t.timestamps
    end

    # Chat. Messages are immutable; read pointers drive unread badges.
    create_table :kt_chat_messages do |t|
      t.string :room_key, null: false
      t.string :author, null: false
      t.string :author_key, null: false
      t.text :body, null: false
      t.jsonb :mentions, null: false, default: []
      t.datetime :created_at, null: false
    end
    add_index :kt_chat_messages, [ :room_key, :id ]

    create_table :kt_chat_reads do |t|
      t.string :reader_key, null: false
      t.string :room_key, null: false
      t.bigint :last_read_id, null: false, default: 0
      t.timestamps
    end
    add_index :kt_chat_reads, [ :reader_key, :room_key ], unique: true

    # Which browser may read an unclaimed name's DMs (digest of that browser's secret).
    create_table :kt_dm_locks do |t|
      t.string :username_key, null: false, index: { unique: true }
      t.string :lock_digest, null: false
      t.timestamps
    end

    # A click-to-call group's chat thread. Its token is only ever sent to call members.
    create_table :kt_call_threads do |t|
      t.string :token, null: false, index: { unique: true }
      t.string :map_slug, null: false
      t.jsonb :participants, null: false, default: []
      t.timestamps
    end
  end
end
