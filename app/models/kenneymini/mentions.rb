module Kenneymini
  # @name mentions in a message body.
  module Mentions
    PATTERN = /(?<![\w@])@([A-Za-z0-9_\-]{2,20})/

    # Keys of the names mentioned (lowercased, unique), filtered to +known+ if given.
    def self.keys_in(body, known: nil)
      keys = body.to_s.scan(PATTERN).flatten.map(&:downcase).uniq
      known ? keys & known.call(keys) : keys
    end
  end
end
