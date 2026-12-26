module Pali
  module Admin
    module Speech
      # What a recogniser heard in a clip from the lab, and (optionally) the
      # clean-up of it into canonical text; a clean-up that fails is said
      # beside what was heard. engine is "stt:<model>", "chat:<model>" or
      # "local". The expected text and known words go to the recogniser and
      # the clean-up only with hint=1: otherwise a model could echo the
      # answer back (the browser still scores against the expected text).
      class TranscriptionsController < BaseController
        def create
          audio = params.require(:audio).read
          return render(json: { error: "send a 16 kHz mono WAV" }, status: :unprocessable_content) unless Pali::Speech::Wav.lab_format?(Pali::Speech::Wav.info(audio))

          heard = transcribe(params.require(:engine), audio)
          cleaned, cleanup_error = clean(heard.text) if params[:cleanup] == "1"
          result = { heard: heard.to_h, cleaned: cleaned&.to_h, cleanup_error:, canonical: Pali::Script.normalise(heard.text, language) }
          log(engine: params[:engine], language: language.code, expected: params[:expected], hint: hint?, **result)
          render json: result
        rescue Pali::OpenRouter::Error => e
          log(engine: params[:engine], language: language.code, expected: params[:expected], hint: hint?, error: e.message)
          cloud_error(e)
        end

        private

        def speech_config = Pali::Speech::Config.current

        # One JSON line per result, so a comparison run can be read back
        # from the log (grep "Pali speech lab:").
        def log(**result) = logger.info("Pali speech lab: #{result.to_json}")

        # [the clean-up, nil], or [nil, why it failed].
        def clean(heard)
          [ Pali::Speech::Cleanup.clean(Pali::Llm.new(client: openrouter, private: false), model: speech_config.cleanup_model, language:, heard:, expected:, known:), nil ]
        rescue Pali::OpenRouter::Error => e
          [ nil, e.message ]
        end

        def hint? = params[:hint] == "1"

        def expected = (params[:expected].to_s.strip.presence if hint?)

        def known = hint? ? params[:known].to_s.split(/[,\s]+/).compact_blank.first(200) : []

        def transcribe(engine, audio)
          kind, model_id = engine.split(":", 2)
          case kind
          when "stt"
            model = Pali::Speech::Catalogue.fetch(openrouter, kind: :stt).find { it.id == model_id } or raise Pali::OpenRouter::Error.new("no such STT model", retryable: false)
            keyterms = expected.to_s.split(/\s+/).map { it.gsub(/[[:punct:]।॥]/, "") } + known
            Pali::Speech::Stt.transcribe(openrouter, model:, audio:, format: "wav", language: speech_config.stt_language(language), prompt: expected, keyterms:)
          when "chat"
            raise Pali::OpenRouter::Error.new("not an audio chat model in config/pali/speech.yml", retryable: false) unless speech_config.chat_models.include?(model_id)

            Pali::Speech::AudioChat.transcribe(Pali::Llm.new(client: openrouter, private: false), model: model_id, language:, audio:, format: "wav", expected:, known:)
          when "local"
            local = Pali::Speech::LocalHttp.configured or raise Pali::OpenRouter::Error.new("no local ASR server (PALI_LOCAL_ASR_URL)", retryable: false)
            local.transcribe(audio:, language:, prompt: expected)
          else
            raise Pali::OpenRouter::Error.new("unknown engine #{engine}", retryable: false)
          end
        end
      end
    end
  end
end
