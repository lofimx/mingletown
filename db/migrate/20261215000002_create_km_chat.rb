# Kenney Mini chat. Messages are immutable; read pointers drive unread badges.
class CreateKmChat < ActiveRecord::Migration[8.1]
  def change
    create_table :km_chat_messages do |t|
      t.string :room_key, null: false
      t.string :author, null: false
      t.string :author_key, null: false
      t.text :body, null: false
      t.jsonb :mentions, null: false, default: []
      t.datetime :created_at, null: false
    end
    add_index :km_chat_messages, [ :room_key, :id ]

    create_table :km_chat_reads do |t|
      t.string :reader_key, null: false
      t.string :room_key, null: false
      t.bigint :last_read_id, null: false, default: 0
      t.timestamps
    end
    add_index :km_chat_reads, [ :reader_key, :room_key ], unique: true

    # Which browser may read an unclaimed name's DMs (digest of that browser's secret).
    create_table :km_dm_locks do |t|
      t.string :username_key, null: false
      t.string :lock_digest, null: false
      t.timestamps
    end
    add_index :km_dm_locks, :username_key, unique: true

    # A click-to-call group's chat thread. Its token is only ever sent to call members.
    create_table :km_call_threads do |t|
      t.string :token, null: false
      t.string :map_slug, null: false
      t.jsonb :participants, null: false, default: [] # display names
      t.timestamps
    end
    add_index :km_call_threads, :token, unique: true
  end
end
