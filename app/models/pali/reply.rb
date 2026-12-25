# An NPC's reply, as the model sends it (JSON, SCHEMA) and as the world uses
# it: the words it says, each with its lemma, English gloss and grammar (so
# glossing a word needs no further call), the player's own words annotated the
# same way (heard: which words the learner produced), an optional stage
# direction (gesture), and proposed events from a closed list, which the server
# decides on.
#
# Pure: parse never raises; a reply that breaks the rules carries its errors
# (and is retried once by the caller, then replaced by a fixed line).
class Pali::Reply
  # Event types, and the fields each needs.
  EVENTS = {
    "give_item" => %w[ item ],
    "ask_for" => %w[ item ],
    "step_done" => %w[ quest step ],
    "point_to" => %w[ place ],
    "english" => []
  }.freeze

  EVENT_FIELDS = %w[ item quest step place ].freeze

  NULLABLE_STRING = { type: %w[ string null ] }.freeze

  TOKEN = {
    type: "object",
    properties: { text: { type: "string" }, lemma: NULLABLE_STRING, gloss: NULLABLE_STRING, grammar: NULLABLE_STRING },
    required: %w[ text lemma gloss grammar ],
    additionalProperties: false
  }.freeze

  SCHEMA = {
    type: "object",
    properties: {
      say: { type: "array", items: TOKEN },
      heard: { type: "array", items: TOKEN },
      gesture: NULLABLE_STRING,
      events: {
        type: "array",
        items: {
          type: "object",
          properties: { type: { type: "string", enum: EVENTS.keys } }.merge(EVENT_FIELDS.to_h { [ it.to_sym, NULLABLE_STRING ] }),
          required: [ "type", *EVENT_FIELDS ],
          additionalProperties: false
        }
      }
    },
    required: %w[ say heard gesture events ],
    additionalProperties: false
  }.freeze

  # Letters each Latin-script language may use (lower case; anything that
  # isn't a letter, such as punctuation and digits, is always allowed).
  PALI_LETTERS = "abcdeghijklmnoprstuvyāīūṅñṭḍṇḷṃ".chars.to_set.freeze
  SANSKRIT_LETTERS = (PALI_LETTERS + "śṣṛṝḹḥ".chars).freeze
  LATIN_LETTERS = { "pi" => PALI_LETTERS, "sa" => SANSKRIT_LETTERS }.freeze
  DEVANAGARI = /\A[\u0900-\u097F\uA8E0-\uA8FF]+\z/

  attr_reader :say, :heard, :gesture, :events, :errors

  def self.parse(json, language:)
    data = JSON.parse(json.to_s.strip.delete_prefix("```json").delete_prefix("```").delete_suffix("```"))
    return invalid("not a JSON object") unless data.is_a?(Hash)

    new(data, language)
  rescue JSON::ParserError
    invalid("not JSON")
  end

  def self.invalid(error) = allocate.tap { it.send(:fail_with, error) }

  # One token as the world keeps it: its four fields, NFC, with ṃ for ṁ.
  def self.token(hash) = hash.slice("text", "lemma", "gloss", "grammar").transform_values { normalise(it) }

  def self.normalise(value) = value.is_a?(String) ? value.unicode_normalize(:nfc).tr("ṁṀ", "ṃṂ").strip : value

  def initialize(data, language)
    @say = tokens(data["say"])
    @heard = tokens(data["heard"])
    @gesture = data["gesture"].presence
    @events = Array(data["events"]).map { |e| e.is_a?(Hash) ? e.compact : {} }
    @errors = check_say + check_events + check_script(language)
  end

  def valid? = errors.empty?

  OPENING = /\A[“‘«(\[]\z/

  # What the NPC says, as one line: words are spaced; punctuation sticks to
  # the word before it, except opening quotes and brackets, which stick to
  # the word after.
  def text
    say.map { it["text"] }.each_cons(2).inject(say.first.to_h["text"].to_s) do |line, (before, token)|
      spaced = (word?(token) || token.match?(OPENING)) && !before.match?(OPENING)
      spaced ? "#{line} #{token}" : "#{line}#{token}"
    end
  end

  def lemmas = words.map { it["lemma"] }

  def words = say.select { word?(it["text"]) }

  private

  def fail_with(error)
    @say = @heard = @events = []
    @gesture = nil
    @errors = [ error ]
  end

  def tokens(list) = Array(list).select { it.is_a?(Hash) }.map { self.class.token(it) }

  def word?(text) = text.to_s.match?(/\p{L}/)

  def check_say
    return [ "says nothing" ] if say.empty?

    words.each_with_index.flat_map do |token, i|
      %w[ lemma gloss ].filter_map { |field| "word #{i + 1} (#{token["text"]}) has no #{field}" if token[field].blank? }
    end
  end

  def check_events
    events.each_with_index.flat_map do |event, i|
      needs = EVENTS[event["type"]]
      next [ "event #{i + 1} has an unknown type (#{event["type"]})" ] unless needs

      needs.filter_map { |field| "event #{i + 1} (#{event["type"]}) needs #{field}" if event[field].blank? }
    end
  end

  def check_script(language)
    wrong = words.map { it["text"] }.reject { written_in?(it, language) }
    return [] if wrong.empty?

    script = language.latin? ? "IAST" : "Devanagari"
    [ "#{language.name} words must be in #{script}: #{wrong.join(", ")}" ]
  end

  def written_in?(text, language)
    letters = text.scan(/\p{L}\p{M}*/)
    return letters.join.match?(DEVANAGARI) unless language.latin?

    letters.all? { LATIN_LETTERS.fetch(language.code).include?(it.downcase) }
  end
end
