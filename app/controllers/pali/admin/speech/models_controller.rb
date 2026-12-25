module Pali
  module Admin
    module Speech
      # OpenRouter's TTS and STT models, for the lab's engine lists (public: no key needed).
      class ModelsController < BaseController
        def index
          client = Pali::OpenRouter.configured || Pali::OpenRouter.new(api_key: nil)
          render json: { tts: Pali::Speech::Catalogue.fetch(client, kind: :tts).map(&:to_h),
                         stt: Pali::Speech::Catalogue.fetch(client, kind: :stt).map(&:to_h) }
        rescue Pali::OpenRouter::Error, JSON::ParserError => e
          render json: { tts: [], stt: [], error: e.message }
        end
      end
    end
  end
end
