module Pali
  # The bookshop's wall (Pali::Drawing): what players drew, or wrote, after
  # its story. A new one is looked at first (Pali::Drawing::Check), and only
  # kept if it can be hung.
  #
  #   index:   { drawings: [{ id, artist, seen, words, image: url | null }], mine, admin }
  #   create   {image: PNG | words} → { hung, comment, comment_english, quest: {...} | null }
  #            or { error: "away" | "format" | "empty" | "tired" | "unavailable" | "not_seen" }
  #   show:    the picture
  #   destroy: takes it down: its artist, or an admin
  class DrawingsController < BaseController
    rate_limit to: 6, within: 1.minute, only: :create, with: -> { render json: { error: "tired" }, status: :too_many_requests }
    DAILY = 30 # looked at, per player

    rate_limit to: DAILY, within: 1.day, only: :create, name: "daily", by: -> { current_username.key }, with: -> { render json: { error: "tired" }, status: :too_many_requests }

    def index
      drawings = Drawing.wall(Library.story.id).map do |d|
        { id: d.id, artist: d.player.username.to_s, seen: d.seen, words: d.words, image: (pali_drawing_path(d, v: d.updated_at.to_i) if d.words.nil?), mine: d.player_id == player.id }
      end
      render json: { drawings:, admin: admin? }
    end

    def show
      drawing = Drawing.hung.where.not(image: nil).find(params[:id])
      response.headers["Cache-Control"] = "private, max-age=300"
      send_data drawing.image, type: "image/png", disposition: "inline"
    end

    def create
      return refuse("away", :forbidden) unless player.near_use?("draw")

      image = params[:image] && (Drawing::Png.clean(params[:image].read) or return refuse("format"))
      words = params[:words].to_s.unicode_normalize(:nfc).squish.first(Drawing::MAX_WORDS).presence unless image
      return refuse("empty") unless image || words

      verdict = look(image, words) or return
      return render(json: told(verdict, hung: false)) unless verdict.hang?

      Drawing.hang(player, Library.story.id, seen: verdict.seen, image:, words:)
      render json: told(verdict, hung: true).merge(quest: Quests.new(player).act("draw")&.as_wire)
    rescue OpenRouter::Error => e
      logger.warn("Pali drawing check failed: #{e.message}")
      e.spent? ? refuse("tired", :too_many_requests) : refuse("not_seen", :bad_gateway)
    end

    def destroy
      drawing = Drawing.hung.find(params[:id])
      return head(:not_found) unless admin? || drawing.player_id == player.id

      drawing.take_down(by: current_username)
      head :no_content
    end

    private

    def admin? = current_user&.admin? || false

    # The verdict, or nil having answered why not.
    def look(image, words)
      config = TalkConfig.current
      llm = Llm.configured(timeout: config.drawing_timeout, account: player.cloud_account("drawing")) or return refuse("unavailable", :service_unavailable)
      call = llm.complete(model: config.drawing_model, messages: Drawing::Check.messages(story: Library.story, image:, words:), schema: Drawing::Check::SCHEMA,
                          schema_name: "drawing", **ModelParameters.filter(config.drawing_model, config.drawing_options))
      Drawing::Check.parse(call.content) || refuse("not_seen", :bad_gateway)
    end

    def told(verdict, hung:) = { hung:, comment: verdict.comment, comment_english: verdict.comment_english, quest: nil }

    def refuse(error, status = :unprocessable_content)
      render(json: { error: }, status:)
      nil
    end
  end
end
