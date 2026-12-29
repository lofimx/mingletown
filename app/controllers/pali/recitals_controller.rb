module Pali
  # Reading a passage aloud to the crowd (Pali::Recital), standing where one
  # does (a map object to read at, in reach): a 16 kHz mono WAV (audio), or
  # the passage typed (text). The recording is kept, unless the player has switched that off (keep: "0"). Heard clips count
  # towards the day's limit (Pali::Usage), as push-to-talk does.
  #
  # Answers { accuracy, drama, comment, comment_english, won, quest: {...} |
  # null } or { error: "away" | "format" | "too_long" | "tired" |
  # "unavailable" | "not_heard" }.
  class RecitalsController < BaseController
    rate_limit to: 12, within: 1.minute, with: -> { render json: { error: "tired" }, status: :too_many_requests }

    MAX_SECONDS = 60
    MAX_TEXT = 1_000

    def create
      passage = Library.passage(params.require(:passage)) or return refuse("format")
      return refuse("away", :forbidden) unless player.near_use?("recital")

      result = params[:text].present? ? Recital.typed(params[:text].to_s.first(MAX_TEXT), passage:) : (heard(passage) or return)
      outcome = Quests.new(player).act("read") if result.won?
      render json: { **result.as_wire, quest: news(outcome) }
    rescue OpenRouter::Error => e
      logger.warn("Pali recital failed: #{e.message}")
      e.spent? ? refuse("tired", :too_many_requests) : refuse("not_heard", :bad_gateway)
    end

    private

    # The result, or nil having answered why not.
    def heard(passage)
      return refuse("tired", :too_many_requests) if Usage.deaf?(player)

      audio = params.require(:audio).read
      info = Speech::Wav.info(audio)
      return refuse("format") unless Speech::Wav.lab_format?(info)
      return refuse("too_long") if info.seconds > MAX_SECONDS

      config = TalkConfig.current
      llm = Llm.configured(timeout: config.reading_timeout, account: player.cloud_account("reading")) or return refuse("unavailable", :service_unavailable)
      call = llm.complete(model: config.reading_model, messages: Recital.messages(passage:, audio:), schema: Recital::SCHEMA, schema_name: "reading",
                          **ModelParameters.filter(config.reading_model, config.reading_options))
      hearing = Hearing.create!(player:, language: "fr", engine: "chat:#{config.reading_model}", seconds: info.seconds, cost: call.cost.to_f, ms: call.ms,
                                text: Recital.said(call.content))
      Recording.keep(player:, audio:, source: "recital", language: "fr", outcome: hearing.text.present? ? "heard" : "empty", expected: passage.text, hearing:, user_agent: request.user_agent.to_s.first(300)) unless params[:keep] == "0"
      Recital.parse(call.content, passage:) || refuse("not_heard", :bad_gateway)
    end

    def refuse(error, status = :unprocessable_content)
      render(json: { error: }, status:)
      nil
    end
  end
end
