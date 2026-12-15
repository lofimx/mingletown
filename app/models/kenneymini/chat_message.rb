module Kenneymini
  # One chat message. Immutable once written.
  class ChatMessage < ApplicationRecord
    MAX_LENGTH = 2000
    PAGE = 50

    validates :room_key, :author, :author_key, presence: true
    validates :body, presence: true, length: { maximum: MAX_LENGTH }

    scope :in_room, ->(room) { where(room_key: room.key) }

    def readonly? = persisted?

    def room = ChatRoom.parse(room_key)

    def as_wire
      { id: id, room: room_key, author: author, body: body, mentions: mentions, at: created_at.iso8601(3) }
    end

    # The newest page before +before_id+, oldest first.
    def self.page(room, before_id: nil, since: nil)
      scope = in_room(room).order(id: :desc).limit(PAGE + 1)
      scope = scope.where(id: ...before_id) if before_id
      scope = scope.where(created_at: since..) if since
      rows = scope.to_a
      [ rows.first(PAGE).reverse, rows.size > PAGE ]
    end
  end
end
