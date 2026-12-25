# Writes the grading sheets and the summary from a run's results.jsonl:
#
#   bin/rails runner script/pali/eval/report.rb -- doc/bort/research/pali-eval-2026-12-24
#
#   sheets/<language>.csv  blind grading sheet per language (share these)
#   key.csv                which reply label is which model (don't share)
#   summary.md             the automatic measures
#   GRADING.md             instructions for graders
require_relative "lib/pali_eval"

module PaliEval
  module Report
    SEED = 2026_12_24 # fixed, so re-running the report shuffles the same way

    module_function

    def write(out, situations:, known:)
      results = File.readlines(File.join(out, "results.jsonl")).map { JSON.parse(it) }
      FileUtils.mkdir_p(File.join(out, "sheets"))
      key = [ %w[ Language Row Situation Reply Model ] ]
      Pali::Language.all.each do |language|
        sheet = Sheet.new(results:, situations:, language:, seed: SEED)
        next if sheet.rows.size == 1

        File.write(File.join(out, "sheets", "#{language.code}-#{language.name.downcase}.csv"), Csv.dump(sheet.rows))
        key += sheet.key.drop(1).map { [ language.name, *it ] }
      end
      File.write(File.join(out, "key.csv"), Csv.dump(key))
      summary = Summary.new(results:, situations:, known:)
      File.write(File.join(out, "summary.md"), "# Pali eval: automatic measures\n\n#{summary.to_markdown}")
      FileUtils.cp(File.join(DIR, "GRADING.md"), out)
    end
  end
end

if File.expand_path($PROGRAM_NAME) == File.expand_path(__FILE__) # run directly, not required by run.rb
  dir = PaliEval::DIR
  out = ARGV.first or abort "usage: bin/rails runner script/pali/eval/report.rb -- <run directory>"
  PaliEval::Report.write(out, situations: PaliEval::Situation.load(YAML.load_file(File.join(dir, "situations.yml"))),
                              known: PaliEval::KnownWords.new(YAML.load_file(File.join(dir, "known_words.yml"))))
  puts "Report: #{out}"
end
