# What may have gone wrong with a recording, from how it went (pure): for
# finding the ones worth listening to, and counting what goes wrong most.
module Pali::Recording::Doubts
  ALL = {
    "early" => "There was already a voice in the first moment: the beginning may be missing",
    "slow" => "The microphone took over half a second to open",
    "unmeasured" => "The loudness meter gave nothing: no pulse, and the end of speech went unnoticed",
    "faint" => "Never loud",
    "unheard" => "Nothing was heard",
    "failed" => "The recogniser failed",
    "again" => "Said again at once after not being heard"
  }.freeze

  EARLY = 0..2 # the first levels, 50 ms each
  LOUD = 0.012 # core/Silence's LEAST: where a voice begins
  SLOW_MS = 500
  SPOKE_SECONDS = 1 # a shorter recording may well have no levels

  module_function

  def of(telemetry:, outcome:, seconds:, again: false)
    levels = telemetry["levels"]
    { "early" => levels && levels[EARLY].to_a.count { it > LOUD } >= 2,
      "slow" => telemetry["opened_ms"].to_i > SLOW_MS,
      "unmeasured" => levels && seconds.to_f > SPOKE_SECONDS && levels.none?(&:positive?),
      "faint" => levels&.any?(&:positive?) && levels.max < LOUD * 2,
      "unheard" => outcome.in?(%w[ empty nothing ]),
      "failed" => !outcome.in?(%w[ heard empty nothing ]),
      "again" => again }.select { |_, doubted| doubted }.keys
  end
end
