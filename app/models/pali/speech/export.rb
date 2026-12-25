require "rubygems/package"

# The lab's recordings as an ASR dataset: a .tar.gz with the WAVs, NeMo
# manifests (one JSON object per line: audio_filepath, duration, text, lang,
# text_latin, speaker, fluency, meant_latin, and French's accent; all languages, and one per
# language) and a README with the consent the
# speakers gave. The text is in Devanagari (what the Indic recognisers are
# trained on) or canonical Latin.
module Pali::Speech::Export
  SCRIPTS = %w[ devanagari latin ].freeze

  module_function

  def manifest_line(clip, script:)
    { audio_filepath: audio_path(clip), duration: clip.seconds, text: clip.text(script), lang: clip.language,
      text_latin: clip.transcript, speaker: clip.speaker, fluency: clip.fluency, meant_latin: clip.intended, accent: clip.accent }.compact.to_json
  end

  def audio_path(clip) = "audio/#{clip.language}/#{clip.id}.wav"

  def readme(clips, script:)
    counts = clips.group_by(&:language).transform_values(&:size).map { |code, n| "#{Pali::Language.fetch(code).name}: #{n}" }
    <<~TEXT
      Mingle Town's Pali world: recordings from the speech lab (#{Time.current.utc.to_date.iso8601}).

      #{counts.join(", ")}. Transcripts in #{script == "devanagari" ? "Devanagari" : "IAST / ISO 15919"} ("text") and canonical Latin ("text_latin").
      Audio: 16 kHz, 16-bit mono WAV. Manifests: NeMo's JSON-lines format, paths relative to this folder.

      Every speaker gave this consent when they were recorded:

        #{Pali::SpeechClip::CONSENT}

      Delete this copy when the work it was made for is done, and whenever a speaker asks.
    TEXT
  end

  # Writes the archive to +io+.
  def write(io, clips, script:)
    gzip = Zlib::GzipWriter.new(io)
    Gem::Package::TarWriter.new(gzip) do |tar|
      add = ->(path, data) { tar.add_file_simple("pali-speech/#{path}", 0o644, data.bytesize) { it.write(data) } }
      add.("README.txt", readme(clips, script:))
      add.("manifest.jsonl", clips.map { manifest_line(it, script:) }.join("\n") + "\n")
      clips.group_by(&:language).each { |code, group| add.("manifest_#{code}.jsonl", group.map { manifest_line(it, script:) }.join("\n") + "\n") }
      clips.each { add.(audio_path(it), it.audio.download) }
    end
    gzip.finish
    io
  end
end
