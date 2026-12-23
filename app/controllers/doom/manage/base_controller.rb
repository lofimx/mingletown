module Doom
  module Manage
    # A space's maps and WADs are for its moderators (Space and World
    # moderators). Everyone else gets a plain 404, so the pages aren't advertised.
    class BaseController < Doom::BaseController
      before_action :require_space_moderator
      before_action { head :not_found if space.deleted? }
    end
  end
end
