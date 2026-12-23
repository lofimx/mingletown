module Doom
  # A Doom Space moderator or member (see Framework::SpaceRoleRecord).
  class SpaceRole < ApplicationRecord
    include Framework::SpaceRoleRecord
  end
end
