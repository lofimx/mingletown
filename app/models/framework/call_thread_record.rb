module Framework
  # A click-to-call group's chat thread. Membership is recorded as people join
  # the call; only recorded participants can read it, during or after the call.
  # Included by each world's CallThread.
  module CallThreadRecord
    extend ActiveSupport::Concern

    included do
      validates :token, presence: true, uniqueness: true, format: { with: /\A[0-9a-f-]{36}\z/ }
    end

    class_methods do
      def join(token, username, map:)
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

      def for_participant(username)
        where("EXISTS (SELECT 1 FROM jsonb_array_elements_text(participants) AS p WHERE lower(p) = ?)", username.key)
      end
    end

    def participant?(username) = participants.any? { Username.key_for(it) == username.key }

    def room = ChatRoom.call(token)

    def title(reader) = "Call with #{(participants.reject { Username.key_for(it) == reader.key }).join(', ').presence || 'you'}"
  end
end
