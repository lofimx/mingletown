# Who is online right now. Enforces "an unclaimed name is locked while online".
class CreatePresences < ActiveRecord::Migration[8.1]
  def change
    create_table :presences do |t|
      t.string :username, null: false
      t.string :username_key, null: false
      t.string :token, null: false
      t.string :world
      t.string :location
      t.datetime :last_seen_at, null: false
      t.timestamps
    end
    add_index :presences, :username_key, unique: true
    add_index :presences, [ :world, :location ]
  end
end
