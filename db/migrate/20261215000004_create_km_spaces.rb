# Spaces: user-created places in Kenney Mini, each with its own maps, chat and
# moderators. Existing maps move into the world's own space ("town").
class CreateKmSpaces < ActiveRecord::Migration[8.1]
  def up
    create_table :km_spaces do |t|
      t.string :name, null: false
      t.string :slug, null: false
      t.string :visibility, null: false, default: "public"
      t.string :access, null: false, default: "members"
      t.string :password_digest
      t.integer :password_version, null: false, default: 0
      t.bigint :home_map_id
      t.string :created_by
      t.string :created_by_key
      t.boolean :town, null: false, default: false
      t.datetime :deleted_at
      t.integer :lock_version, null: false, default: 0
      t.timestamps
    end
    add_index :km_spaces, :slug, unique: true
    add_index :km_spaces, :created_by_key
    add_index :km_spaces, :town, unique: true, where: "town"

    # Space moderators and members. An unclaimed name's entry is bound to the
    # browser session using it when it was added (bound_token = its presence token).
    create_table :km_space_roles do |t|
      t.references :space, null: false, foreign_key: { to_table: :km_spaces }, index: false
      t.string :username, null: false
      t.string :username_key, null: false
      t.string :role, null: false
      t.string :bound_token
      t.timestamps
    end
    add_index :km_space_roles, [ :space_id, :username_key ], unique: true
    add_index :km_space_roles, :username_key

    # Claimed names that entered a password-protected space's current password.
    create_table :km_space_passes do |t|
      t.references :space, null: false, foreign_key: { to_table: :km_spaces }, index: false
      t.string :username_key, null: false
      t.integer :password_version, null: false
      t.timestamps
    end
    add_index :km_space_passes, [ :space_id, :username_key ], unique: true

    add_reference :km_maps, :space, foreign_key: { to_table: :km_spaces }
    remove_index :km_maps, :slug
    add_index :km_maps, [ :space_id, :slug ], unique: true

    town_id = select_value(<<~SQL)
      INSERT INTO km_spaces (name, slug, visibility, town, created_at, updated_at)
      VALUES ('Kenney Mini Town', 'town', 'public', TRUE, NOW(), NOW()) RETURNING id
    SQL
    execute "UPDATE km_maps SET space_id = #{town_id}"
    execute <<~SQL
      UPDATE km_spaces SET home_map_id = COALESCE(
        (SELECT id FROM km_maps WHERE slug = 'plaza' AND deleted_at IS NULL),
        (SELECT MIN(id) FROM km_maps WHERE deleted_at IS NULL))
      WHERE id = #{town_id}
    SQL
    change_column_null :km_maps, :space_id, false

    # Chat rooms: "world" becomes the town's space room; map rooms are keyed by id (slugs repeat across spaces).
    %w[ km_chat_messages km_chat_reads ].each do |table|
      execute "UPDATE #{table} SET room_key = 'space:#{town_id}' WHERE room_key = 'world'"
      execute <<~SQL
        UPDATE #{table} t SET room_key = 'map:' || m.id
        FROM km_maps m WHERE t.room_key = 'map:' || m.slug
      SQL
    end
  end

  def down
    raise ActiveRecord::IrreversibleMigration
  end
end
