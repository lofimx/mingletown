# The Pali speech lab's tables (plans/2026-12-24-pali-first-pass.md, phase 2):
# blind-comparison ratings of TTS voices, consented recordings for the ASR
# eval set (the WAV kept by ActiveStorage), and cloud TTS audio cached so a
# line is paid for once.
class CreatePlSpeechTables < ActiveRecord::Migration[8.1]
  def change
    create_table :pl_speech_ratings do |t|
      t.references :user, null: false, foreign_key: true
      t.string "language", null: false
      t.text "text", null: false
      t.string "engine", null: false
      t.string "voice", null: false, default: ""
      t.string "feed", null: false
      t.integer "score", null: false
      t.datetime "created_at", null: false
      t.index [ "language", "engine", "voice" ]
    end

    create_table :pl_speech_clips do |t|
      t.references :user, null: false, foreign_key: true
      t.string "language", null: false
      t.text "transcript", null: false
      t.string "speaker", null: false # as the speaker wants to be credited, or "anonymous"
      t.datetime "consented_at", null: false
      t.float "seconds", null: false
      t.datetime "created_at", null: false
      t.datetime "updated_at", null: false
      t.index [ "language", "created_at" ]
    end

    create_table :pl_audio do |t|
      t.string "digest", null: false # of engine, model, voice, format, options and text
      t.string "model", null: false
      t.string "voice", null: false, default: ""
      t.string "language", null: false
      t.string "content_type", null: false
      t.binary "data", null: false
      t.datetime "created_at", null: false
      t.index [ "digest" ], unique: true
    end
  end
end
