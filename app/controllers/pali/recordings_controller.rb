module Pali
  # What push-to-talk recorded, whole, kept to find out why hearing goes
  # wrong (Pali::Recording): sent by speech/Ears once the line has been
  # heard, or hasn't. Answers 201, or 422 if it isn't kept.
  class RecordingsController < BaseController
    rate_limit to: 40, within: 1.minute, with: -> { head :too_many_requests }

    MAX_BYTES = 2.megabytes

    def create
      audio = params.require(:audio)
      return head(:content_too_large) if audio.size > MAX_BYTES

      kept = Recording.keep(player:, audio: audio.read, telemetry: params[:telemetry].to_s.first(50_000), source: params[:source], language: params[:language],
                            persona: Persona.all.find { it.id == params[:npc] }&.id, outcome: params[:outcome], expected: params[:expected].to_s.first(500).presence,
                            hearing: Hearing.find_by(id: params[:hearing_id], player:), user_agent: request.user_agent.to_s.first(300))
      head(kept ? :created : :unprocessable_content)
    end
  end
end
