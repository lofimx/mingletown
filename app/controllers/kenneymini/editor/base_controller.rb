module Kenneymini
  module Editor
    # The map editor is for moderators only. Everyone else gets a plain 404,
    # so the editor isn't advertised.
    class BaseController < Kenneymini::BaseController
      before_action :require_moderator

      private

      def require_moderator
        head :not_found unless moderator?
      end
    end
  end
end
