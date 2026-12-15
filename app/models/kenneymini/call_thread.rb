module Kenneymini
  # A click-to-call group's chat thread. Membership is recorded as people join
  # the call; only recorded participants can read it, during or after the call.
  class CallThread < ApplicationRecord
    validates :token, presence: true, uniqueness: true, format: { with: /\A[0-9a-f-]{36}\z/ }

    def self.join(token, username, map:)
      thread = create_with(map_slug: map.slug).find_or_create_by!(token: token)
      thread.with_lock do
        unless thread.participant?(username)
          thread.update!(participants: thread.participants + [ username.display ])
        end
      end
      thread
    rescue ActiveRecord::RecordNotUnique
      retry
    end

    def self.for_participant(username)
      where("EXISTS (SELECT 1 FROM jsonb_array_elements_text(participants) AS p WHERE lower(p) = ?)", username.key)
    end

    def participant?(username) = participants.any? { Username.key_for(it) == username.key }

    def room = ChatRoom.call(token)

    def title(reader) = "Call with #{(participants.reject { Username.key_for(it) == reader.key }).join(', ').presence || 'you'}"
  end
end
