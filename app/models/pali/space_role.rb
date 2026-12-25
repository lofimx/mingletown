module Pali
  # A Pali space moderator or member (see Framework::SpaceRoleRecord).
  class SpaceRole < ApplicationRecord
    include Framework::SpaceRoleRecord
  end
end
