module Kenneymini
  # How far a name has read in a room.
  class ChatRead < ApplicationRecord
    def self.mark(reader_key, room, message_id)
      upsert({ reader_key: reader_key, room_key: room.key, last_read_id: message_id.to_i },
        unique_by: [ :reader_key, :room_key ],
        on_duplicate: Arel.sql("last_read_id = GREATEST(km_chat_reads.last_read_id, EXCLUDED.last_read_id), updated_at = now()"))
    end
  end
end
