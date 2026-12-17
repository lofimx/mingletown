# An optional email per claimed name, used only for password resets.
class AddEmailToUsers < ActiveRecord::Migration[8.1]
  def change
    add_column :users, :email, :string
    add_column :users, :email_verified_at, :datetime
  end
end
