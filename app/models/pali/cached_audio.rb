# A line spoken by a cloud TTS model, kept so it is paid for once: keyed by a
# digest of everything that shapes the audio (model, voice, format, options,
# text). Browser engines need no cache.
class Pali::CachedAudio < ApplicationRecord
  self.table_name = "pl_audio"

  def self.digest(**parts) = Digest::SHA256.hexdigest(parts.sort.to_h.to_json)

  # The cached audio, or the block's (a Pali::Speech::Tts::Audio) stored first.
  def self.fetch(digest:, model:, voice:, language:)
    if (hit = find_by(digest:))
      return [ Pali::Speech::Tts::Audio.new(data: hit.data, content_type: hit.content_type), true ]
    end

    audio = yield
    create!(digest:, model:, voice: voice.to_s, language:, content_type: audio.content_type, data: audio.data)
    [ audio, false ]
  rescue ActiveRecord::RecordNotUnique
    [ audio, false ] # two lab tabs asked at once: the other one stored it
  end
end
