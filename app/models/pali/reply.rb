# An NPC's reply, as the model sends it (JSON, SCHEMA) and as the world uses
# it: the words it says, each with its lemma, English gloss and grammar (so
# glossing a word needs no further call) and, in Japanese, its reading in
# kana; the player's own words annotated the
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

  # Japanese words carry their reading too (other languages aren't asked for
  # one: a field on every word would slow every reply).
  READ_TOKEN = TOKEN.merge(properties: TOKEN[:properties].merge(reading: NULLABLE_STRING), required: %w[ text reading lemma gloss grammar ]).freeze

  def self.schema(language) = language.japanese? ? JAPANESE_SCHEMA : SCHEMA

  schema_of = lambda do |token|
    {
      type: "object",
      properties: {
        say: { type: "array", items: token },
        heard: { type: "array", items: token },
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
  end

  SCHEMA = schema_of.(TOKEN)
  JAPANESE_SCHEMA = schema_of.(READ_TOKEN)

  # Letters each Latin-script language may use (lower case; anything that
  # isn't a letter, such as punctuation and digits, is always allowed).
  PALI_LETTERS = "abcdeghijklmnoprstuvyāīūṅñṭḍṇḷṃ".chars.to_set.freeze
  SANSKRIT_LETTERS = (PALI_LETTERS + "śṣṛṝḹḥ".chars).freeze
  FRENCH_LETTERS = ("a".."z").to_a.concat("àâäçéèêëîïôöùûüÿœæ".chars).to_set.freeze
  LATIN_LETTERS = { "pi" => PALI_LETTERS, "sa" => SANSKRIT_LETTERS, "fr" => FRENCH_LETTERS }.freeze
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

  # One token as the world keeps it: its fields, NFC, with ṃ for ṁ. A
  # Japanese word written in kana is its own reading.
  def self.token(hash)
    token = hash.slice("text", "reading", "lemma", "gloss", "grammar").transform_values { normalise(it) }
    token["reading"] = token["text"] if token.key?("reading") && token["reading"].blank? && Pali::Japanese.kana?(token["text"])
    token["reading"].blank? ? token.except("reading") : token
  end

  def self.normalise(value) = value.is_a?(String) ? value.unicode_normalize(:nfc).tr("ṁṀ", "ṃṂ").strip : value

  def initialize(data, language)
    @language = language
    @say = tokens(data["say"])
    @heard = tokens(data["heard"])
    @gesture = data["gesture"].presence
    @events = Array(data["events"]).map { |e| e.is_a?(Hash) ? e.compact : {} }
    @errors = check_say + check_events + check_script + check_readings
  end

  def valid? = errors.empty?

  # What the NPC says, as one line, spaced as its language is.
  def text
    say.map { it["text"] }.each_cons(2).inject(say.first.to_h["text"].to_s) do |line, (before, token)|
      @language.spaced?(before, token) ? "#{line} #{token}" : "#{line}#{token}"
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

  def check_script
    wrong = words.map { it["text"] }.reject { written_properly?(it) }
    wrong.empty? ? [] : [ "#{@language.name} words must be in #{@language.script_name}: #{wrong.join(", ")}" ]
  end

  def written_properly?(text)
    return Pali::Japanese.written?(text) if @language.japanese?

    letters = text.scan(/\p{L}\p{M}*/)
    return letters.join.match?(DEVANAGARI) if @language.script == :devanagari

    letters.all? { LATIN_LETTERS.fetch(@language.code).include?(it.downcase) }
  end

  def check_readings
    return [] unless @language.japanese?

    wrong = words.reject { Pali::Japanese.kana?(it["reading"]) }.map { it["text"] }
    wrong.empty? ? [] : [ "each word needs its reading in kana: #{wrong.join(", ")}" ]
  end
end
