module Pali
  # What a player made of a story (Pali::Library's): a picture they drew (a
  # PNG), or, instead, some words. It hangs in the bookshop, with their
  # name, for everyone to see: one each, the latest. Nothing's kept that the
  # check (Pali::Drawing::Check) didn't find fit to hang. Admins can take
  # one down; it stays, unseen, until its artist hangs another.
  class Drawing < ApplicationRecord
    MAX_WORDS = 600
    WALL = 60 # hung at once, the latest first

    belongs_to :player

    validates :words, length: { maximum: MAX_WORDS }
    validates :seen, presence: true
    validate { errors.add(:base, "is a picture or words") if image.nil? == words.blank? }

    scope :hung, -> { where(removed_at: nil) }

    # The latest on the wall, without their pictures' bytes.
    def self.wall(story) = hung.where(story:).includes(:player).order(updated_at: :desc).limit(WALL).select(column_names - %w[ image ])

    # Hangs +player+'s, in place of the one before.
    def self.hang(player, story, seen:, image: nil, words: nil)
      drawing = find_or_initialize_by(player:, story:)
      drawing.update!(image:, words: words.presence, seen: seen.first(300), removed_at: nil, removed_by: nil, updated_at: Time.current)
      drawing
    rescue ActiveRecord::RecordNotUnique
      retry
    end

    def hung? = removed_at.nil?

    def take_down(by:) = update!(removed_at: Time.current, removed_by: by.to_s)
  end
end
