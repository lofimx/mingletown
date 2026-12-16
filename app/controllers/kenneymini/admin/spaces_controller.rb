module Kenneymini
  module Admin
    # Every space, live and deleted, for site admins and World moderators:
    # takedowns (soft delete) and restores. Hidden (404) from everyone else.
    class SpacesController < Kenneymini::BaseController
      before_action :require_overseer

      def index
        @spaces = Space.order(:town).order(Arel.sql("deleted_at IS NOT NULL"), :name).includes(:roles)
        @map_counts = Map.live.group(:space_id).count
      end

      def destroy
        space.soft_delete!
        space.access_changed!
        redirect_to kenneymini_admin_spaces_path, notice: "#{space.name} deleted."
      rescue ActiveRecord::RecordNotDestroyed => e
        redirect_to kenneymini_admin_spaces_path, alert: e.message
      end

      def restore
        space.restore!
        redirect_to kenneymini_admin_spaces_path, notice: "#{space.name} restored."
      end

      private

      def require_overseer
        head :not_found unless current_user&.admin? || world_moderator?
      end
    end
  end
end
