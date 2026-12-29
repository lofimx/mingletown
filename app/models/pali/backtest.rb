# Hearing the same recordings (Pali::Recording) again, by other recognisers
# or in another way, against what was really said. Each answer is kept on its
# recording ("engine|cut": as "sent" at the time, or the "whole" of it), so
# nothing is asked, or paid for, twice; and where two disagree can be seen
# at /pali/admin/recordings.
class Pali::Backtest
  CUTS = %w[ sent whole ].freeze

  # +right+: the part of clips with nothing wrong; +errors+: letters wrong for each one said (both 0 to 1, or more).
  Row = Data.define(:key, :clips, :right, :errors)

  def initialize(listening:) = @listening = listening

  def run(recordings, engines:, cuts: CUTS)
    recordings.each do |recording|
      engines.product(cuts).each do |engine, cut|
        key = "#{engine}|#{cut}"
        next if recording.answers.key?(key)

        text = @listening.transcribe(engine:, language: recording.language_value, audio: recording.sent(whole: cut == "whole"), keyterms: recording.hearing&.keyterms || []).text
        recording.update!(answers: recording.answers.merge(key => text))
      rescue Pali::OpenRouter::Error, Pali::Listening::NotHeard => e
        Rails.logger.warn("Pali backtest: recording #{recording.id}, #{key}: #{e.message}")
      end
    end
  end

  class << self
    # How each way did over +recordings+ with a reference, best first; "at the time|sent" is what the player got.
    def report(recordings)
      tried = recordings.select(&:reference).flat_map do |r|
        { "at the time|sent" => r.heard.to_s, **r.answers }.map { |key, text| [ key, errors(r.reference, text, r.language_value) ] }
      end
      tried.group_by(&:first).map { |key, all| Row.new(key:, clips: all.size, right: all.count { it[1].zero? }.fdiv(all.size), errors: all.sum { it[1] }.fdiv(all.size)) }.sort_by(&:errors)
    end

    # Letters wrong in +text+ for each one of +reference+, whatever the script, capitals, spaces and marks.
    def errors(reference, text, language)
      wanted, got = [ reference, text ].map { Pali::Script.normalise(it.to_s, language).unicode_normalize(:nfkc).downcase.gsub(/[^\p{L}\p{M}\p{N}]/, "") }
      return got.empty? ? 0.0 : 1.0 if wanted.empty?

      DidYouMean::Levenshtein.distance(wanted, got).fdiv(wanted.length)
    end
  end
end
