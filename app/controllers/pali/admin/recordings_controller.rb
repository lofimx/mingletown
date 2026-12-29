module Pali
  module Admin
    # What players said, as recorded (Pali::Recording): what goes wrong most,
    # and each one to listen to, with what was heard, everything known of the
    # moment, and a box for what was really said (which back-tests need).
    class RecordingsController < BaseController
      PER_PAGE = 50
      FILTERS = %i[ language source outcome ].freeze

      def index
        @page = [ params[:page].to_i, 1 ].max
        found = filtered
        @total = found.count
        @counts = Recording::Doubts::ALL.keys.index_with { |doubt| found.where("doubts @> ARRAY[?]::varchar[]", doubt).count }
        @outcomes = found.group(:language, :outcome).count.group_by { |(language, _), _| language }
        @recordings = found.includes(:player, :hearing).order(id: :desc).offset((@page - 1) * PER_PAGE).limit(PER_PAGE + 1).to_a
        @more = @recordings.size > PER_PAGE
        @recordings = @recordings.first(PER_PAGE)
      end

      def show
        @recording = recording
      end

      def update
        if recording.update(params.expect(recording: [ :truth, :note ]).transform_values(&:presence))
          redirect_to pali_admin_recording_path(recording), notice: "Written down."
        else
          redirect_to pali_admin_recording_path(recording), alert: recording.errors.full_messages.to_sentence
        end
      end

      def destroy
        recording.destroy!
        redirect_to pali_admin_recordings_path, notice: "Deleted.", status: :see_other
      end

      # ?sent=1: what the recogniser was given, instead of the whole.
      def audio
        send_data recording.sent(whole: params[:sent].blank?), type: "audio/wav", disposition: "inline"
      end

      private

      def recording = @recording ||= Recording.find(params[:id])

      def filtered
        found = Recording.where(filters)
        found = found.where("doubts @> ARRAY[?]::varchar[]", params[:doubt]) if params[:doubt].in?(Recording::Doubts::ALL.keys)
        found = found.where(player: Player.where(username_key: params[:player].to_s.downcase)) if params[:player].present?
        found
      end

      def filters = params.permit(*FILTERS).to_h.compact_blank
      helper_method :filters
    end
  end
end
