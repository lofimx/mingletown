module Framework
  # What a sign can say: set in the map editor, or written by visitors on a
  # dynamic sign. Plain text, kept as lines (the sign dialog shows them
  # as-is, never as HTML). Pure.
  module SignText
    MAX_CHARS = 500
    MAX_LINES = 12
    LIMITS = "at most #{MAX_CHARS} characters and #{MAX_LINES} lines".freeze

    # The cleaned text, or nil if it's too long (refused, not cut short:
    # cutting would lose what someone meant to say).
    def self.clean(text)
      return "" unless text.is_a?(String)

      cleaned = text.unicode_normalize.gsub(/\r\n?/, "\n").gsub(/[^\P{Cc}\n]/, "").gsub(/[ \u00a0]+$/, "").strip
      cleaned if cleaned.length <= MAX_CHARS && cleaned.lines.size <= MAX_LINES
    end
  end
end
