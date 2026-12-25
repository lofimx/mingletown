module Pali
  module Admin
    module Speech
      # Blind-comparison ratings: every rating so far (the lab summarises
      # them), and one comparison's scores at a time.
      class RatingsController < BaseController
        def index
          render json: Pali::SpeechRating.order(:id).map(&:as_json)
        end

        def create
          ratings = params.require(:ratings).map do |r|
            Pali::SpeechRating.new(user: current_user, language: language.code, text: params.require(:text),
                                   **r.permit(:engine, :voice, :feed, :score).to_h.symbolize_keys)
          end
          return render(json: { error: "rate two to four voices" }, status: :unprocessable_content) unless ratings.size.between?(2, 4)

          if ratings.all?(&:valid?)
            Pali::SpeechRating.transaction { ratings.each(&:save!) }
            render json: ratings.map(&:as_json), status: :created
          else
            render json: { error: ratings.flat_map { it.errors.full_messages }.uniq.to_sentence }, status: :unprocessable_content
          end
        end
      end
    end
  end
end
