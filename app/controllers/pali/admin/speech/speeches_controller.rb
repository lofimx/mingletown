module Pali
  module Admin
    module Speech
      # A line spoken by a cloud TTS model (cached in pl_audio).
      class SpeechesController < BaseController
        def create
          client = openrouter
          model = Pali::Speech::Catalogue.fetch(client, kind: :tts).find { it.id == params.require(:model) }
          return render(json: { error: "no such speech model" }, status: :unprocessable_content) unless model

          options = { input: params.require(:text).to_s.first(1000), voice: params[:voice].presence, speed: params[:speed].presence, instructions: params[:instructions].presence }
          digest = Pali::CachedAudio.digest(model: model.id, format: model.tts_format, **options)
          audio, cached = Pali::CachedAudio.fetch(digest:, model: model.id, voice: options[:voice], language: language.code) do
            Pali::Speech::Tts.speak(client, model:, **options)
          end
          response.headers["X-Pali-Cached"] = cached.to_s
          send_data audio.data, type: audio.content_type, disposition: "inline"
        rescue Pali::OpenRouter::Error => e
          cloud_error(e)
        end
      end
    end
  end
end
