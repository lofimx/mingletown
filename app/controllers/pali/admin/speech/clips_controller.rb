module Pali
  module Admin
    module Speech
      # Consented recordings for the ASR eval set: list, save, play, delete,
      # and export (a .tar.gz with NeMo manifests).
      class ClipsController < BaseController
        def index
          render json: Pali::SpeechClip.order(created_at: :desc).map(&:as_json)
        end

        def create
          clip = Pali::SpeechClip.recorded(user: current_user, file: params.require(:audio), language: language.code, accent: params[:accent],
                                           transcript: Pali::Script.normalise(params[:transcript].to_s.strip, language).presence,
                                           speaker: params[:speaker].to_s.strip.presence || "anonymous", consent: params[:consent] == "1",
                                           fluency: params[:fluency].presence || "learner",
                                           meant: Pali::Script.normalise(params[:meant].to_s.strip, language).presence)
          if clip.save
            render json: clip.as_json, status: :created
          else
            render json: { error: clip.errors.full_messages.to_sentence }, status: :unprocessable_content
          end
        end

        def audio
          send_data clip.audio.download, type: "audio/wav", disposition: "inline"
        end

        def destroy
          clip.audio.purge
          clip.destroy!
          head :no_content
        end

        def export
          script = Pali::Speech::Export::SCRIPTS.include?(params[:script]) ? params[:script] : "devanagari"
          clips = Pali::SpeechClip.order(:id).includes(audio_attachment: :blob).to_a
          send_data Pali::Speech::Export.write(StringIO.new.binmode, clips, script:).string, type: "application/gzip",
                    filename: "pali-speech-#{Time.current.utc.strftime("%Y%m%d")}.tar.gz"
        end

        private

        def clip = @clip ||= Pali::SpeechClip.find(params[:id])
      end
    end
  end
end
