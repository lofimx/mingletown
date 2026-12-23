module Doom
  # A place inside Doom with its own maps, chat and moderators (see
  # Framework::SpaceRecord), and the WADs its maps come from. The world's
  # own space ("town") is the Doom Office.
  class Space < ApplicationRecord
    include Framework::SpaceRecord

    has_many :wads, dependent: :destroy

    # How much room its WADs take, in bytes.
    def wad_bytes = wads.joins(file_attachment: :blob).sum("active_storage_blobs.byte_size")
  end
end
