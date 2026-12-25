# Japanese words' readings, and which French a lab recording is in.
class AddFrenchAndJapaneseToPlTables < ActiveRecord::Migration[8.1]
  def change
    add_column :pl_vocab, :reading, :string, limit: 120
    add_column :pl_speech_clips, :accent, :string, limit: 10
  end
end
