module Doom
  # A claimed name that entered a password-protected space's password. Valid
  # until the moderators change the password (password_version moves on).
  class SpacePass < ApplicationRecord
    belongs_to :space, class_name: "Doom::Space"
  end
end
