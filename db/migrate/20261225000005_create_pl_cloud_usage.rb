# What cloud calls (OpenRouter) used, added up by month, user, service and
# model (Pali::CloudUsage).
class CreatePlCloudUsage < ActiveRecord::Migration[8.1]
  def change
    create_table :pl_cloud_usage do |t|
      t.date :month, null: false
      t.string :username_key, null: false, default: ""
      t.string :service, null: false
      t.string :model, null: false
      t.integer :calls, null: false, default: 0
      t.integer :failures, null: false, default: 0
      t.integer :unpriced, null: false, default: 0
      t.bigint :prompt_tokens, null: false, default: 0
      t.bigint :cached_tokens, null: false, default: 0
      t.bigint :completion_tokens, null: false, default: 0
      t.float :seconds, null: false, default: 0
      t.decimal :cost, precision: 14, scale: 8, null: false, default: 0
      t.timestamps
      t.index [ :month, :username_key, :service, :model ], unique: true, name: "index_pl_cloud_usage_on_what_it_counts"
    end
  end
end
