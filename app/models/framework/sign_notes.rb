module Framework
  # Notes on dynamic signs (see SignNoteRecord): what a sign shows the person
  # who reads it, and writing, clearing and putting back notes. Writing needs
  # a claimed name; clearing and putting back need a moderator (the channel
  # checks both). Notes are plain text (SignText).
  module SignNotes
    HISTORY = 20
    WRITES = 10 # per name per window
    WINDOW = 10.minutes

    Refusal = Data.define(:message)

    # The sign at +usable+ (from Map#usables) as +reader+ sees it.
    def self.read(map, usable, claimed:, moderator:)
      dynamic = usable["dynamic"] == true
      notes = dynamic ? notes_class(map).on(map, usable["x"], usable["z"]).limit(HISTORY).to_a : []
      current = notes.first unless notes.first&.blank?
      { type: "sign", x: usable["x"], z: usable["z"], name: usable["name"], text: usable["text"], link: usable["link"], dynamic: dynamic,
        note: current&.as_wire, can_write: dynamic && claimed, can_moderate: dynamic && moderator,
        history: dynamic && moderator ? notes.reject(&:blank?).map(&:as_wire) : [] }
    end

    # A visitor's note: the note, or a Refusal saying why not.
    def self.write(map, usable, text:, author:)
      cleaned = SignText.clean(text)
      return Refusal.new("Notes can be #{SignText::LIMITS}.") if cleaned.nil?
      return Refusal.new("Write something first.") if cleaned.empty?
      return Refusal.new("You've written a lot of notes just now. Please wait a few minutes.") if too_many?(map, author)

      add(map, usable, text: cleaned, author: author.display, author_key: author.key)
    end

    # A moderator clears the sign (a blank note, so the old one can be put back).
    def self.clear(map, usable, moderator:) = add(map, usable, text: "", author: moderator.display, author_key: moderator.key)

    # A moderator puts an earlier note back, as its author wrote it.
    def self.restore(map, usable, note_id:)
      old = notes_class(map).on(map, usable["x"], usable["z"]).find_by(id: note_id)
      return Refusal.new("That note isn't on this sign.") if old.nil? || old.blank?

      add(map, usable, text: old.text, author: old.author, author_key: old.author_key)
    end

    def self.add(map, usable, **attrs) = notes_class(map).create!(map_id: map.id, x: usable["x"], z: usable["z"], **attrs)

    def self.too_many?(map, author)
      RateLimits.increment("signs:#{map.class.module_parent::WORLD}:#{author.key}", 1, expires_in: WINDOW).to_i > WRITES
    end

    def self.notes_class(map) = map.class.module_parent::SignNote
    private_class_method :add, :too_many?, :notes_class
  end
end
