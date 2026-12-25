module Pali
  module Admin
    # The speech lab: try, compare and rate TTS voices, try recognisers on
    # recorded clips, and keep consented clips for the ASR eval set.
    class SpeechController < BaseController
      def show
        @lab = Pali::Speech::Config.current.to_lab.merge(languages: Pali::Language.all.map { it.to_h.slice(:code, :name, :native_name) },
                                                       consent: Pali::SpeechClip::CONSENT, cloud: Pali::OpenRouter.api_key.present?, urls:)
      end

      private

      def urls
        { models: pali_admin_speech_models_path, speeches: pali_admin_speech_speeches_path, transcriptions: pali_admin_speech_transcriptions_path,
          ratings: pali_admin_speech_ratings_path, clips: pali_admin_speech_clips_path }
      end
    end
  end
end
