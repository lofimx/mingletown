module Pali
  module Admin
    # Every conversation with an NPC, newest first, and each one's
    # transcript: what was said, how each NPC line was had (ok, retried,
    # fallback, tired) and what it cost. For checking the NPCs' language and
    # behaviour, and spending.
    class ConversationsController < BaseController
      PER_PAGE = 50

      def index
        @page = [ params[:page].to_i, 1 ].max
        @conversations = Conversation.includes(:player).order(updated_at: :desc).offset((@page - 1) * PER_PAGE).limit(PER_PAGE + 1).to_a
        @more = @conversations.size > PER_PAGE
        @conversations = @conversations.first(PER_PAGE)
        @counts = Utterance.where(conversation: @conversations).group(:conversation_id).count
        @spent_today = Utterance.where(created_at: Time.current.utc.beginning_of_day..).sum(:cost).to_f
        @spent_this_month = Usage.spent_this_month
        @ceiling = TalkConfig.current.monthly_ceiling
      end

      def show
        @conversation = Conversation.includes(:player, :utterances).find(params[:id])
        @npc = @conversation.npc
      end
    end
  end
end
