module Kenneymini
  module Editor
    # The map editor is for the space's moderators (Space and World moderators).
    # Everyone else gets a plain 404, so the editor isn't advertised.
    class BaseController < Kenneymini::BaseController
      before_action :require_space_moderator
      before_action { head :not_found if space.deleted? }
    end
  end
end
