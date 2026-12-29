module Pali
  # Push-to-talk in a conversation (phase 7): a 16 kHz mono WAV of what the
  # learner said, in a language, to an NPC; what the recogniser heard comes
  # back as canonical text for the learner to check and say (Pali::Listening).
  # Within the limits of Pali::Usage; a clip at most world_max_seconds long.
  #
  # Answers { text, canonical, id } or { error: "format" | "too_long" | "tired" |
  # "unavailable" | "not_heard" }.
  class HearingsController < BaseController
    rate_limit to: 30, within: 1.minute, with: -> { render json: { error: "tired" }, status: :too_many_requests }

    def create
      return render(json: { error: "unavailable" }, status: :forbidden) unless player.character_chosen?
      return render(json: { error: "tired" }, status: :too_many_requests) if Usage.deaf?(player)

      audio = params.require(:audio).read
      info = Speech::Wav.info(audio)
      return render(json: { error: "format" }, status: :unprocessable_content) unless Speech::Wav.lab_format?(info)
      return render(json: { error: "too_long" }, status: :unprocessable_content) if info.seconds > speech_config.world_max_seconds

      client = OpenRouter.configured(timeout: speech_config.world_timeout, account: player.cloud_account("hearing")) or return render(json: { error: "unavailable" }, status: :service_unavailable)
      heard = Listening.new(client:, config: speech_config).hear(player:, language:, audio:, persona:)
      render json: { text: heard.text, canonical: heard.canonical, id: heard.hearing.id }
    rescue OpenRouter::Error, Listening::NotHeard => e
      logger.warn("Pali hearing failed: #{e.message}")
      return render(json: { error: "tired" }, status: :too_many_requests) if e.is_a?(OpenRouter::Error) && e.spent?

      render json: { error: "not_heard" }, status: :bad_gateway
    end

    private

    def speech_config = Speech::Config.current

    def language = Language.fetch(params.require(:language))

    def persona = Persona.all.find { it.id == params[:npc] && it.speaks?(language) }
  end
end
