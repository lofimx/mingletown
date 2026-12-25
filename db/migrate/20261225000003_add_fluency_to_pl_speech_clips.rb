class AddFluencyToPlSpeechClips < ActiveRecord::Migration[8.1]
  # For the ASR comparison (phase 8): whether the speaker is fluent or a
  # learner (the thresholds apply to fluent speech), and what a learner meant
  # to say when it differs from what they said (for intent accuracy).
  def change
    add_column :pl_speech_clips, :fluency, :string, null: false, default: "learner"
    add_column :pl_speech_clips, :meant, :text
  end
end
