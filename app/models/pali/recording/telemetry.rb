# What a browser says of a recording (Pali::Recording), kept only as far as
# it's what we expect: anybody can send anything. Pure.
module Pali::Recording::Telemetry
  LEVELS = 1300 # a little over a minute, twenty a second
  MICROPHONE = %w[ sampleRate channelCount echoCancellation noiseSuppression autoGainControl latency ].freeze
  STOPS = %w[ finished nothing limit pressed ].freeze

  module_function

  # +json+: a string or a hash.
  def clean(json)
    data = json.is_a?(String) ? JSON.parse(json) : json.to_h.deep_stringify_keys
    return {} unless data.is_a?(Hash)

    cut = data["cut"]
    microphone = data["microphone"].is_a?(Hash) ? data["microphone"].slice(*MICROPHONE).select { |_, v| v.is_a?(Numeric) || v == true || v == false } : nil
    { "opened_ms" => number(data["opened_ms"], 0..600_000), "warm" => ([ true, false ].include?(data["warm"]) ? data["warm"] : nil),
      "microphone" => microphone, "stopped" => data["stopped"].presence_in(STOPS),
      "levels" => (data["levels"].first(LEVELS).map { number(it, 0..1) || 0 } if data["levels"].is_a?(Array)),
      "cut" => (cut if cut.is_a?(Array) && cut.size == 2 && cut.all?(Integer) && cut[0] >= 0 && cut[1] > cut[0]),
      "gain" => number(data["gain"], 1..100) }.compact
  rescue JSON::ParserError
    {}
  end

  def number(value, range) = (value if value.is_a?(Numeric) && range.cover?(value))
end
