module Pali
  # A claimed name that entered a password-protected space's password (see Framework::SpaceRecord).
  class SpacePass < ApplicationRecord
    belongs_to :space, class_name: "Pali::Space"
  end
end
