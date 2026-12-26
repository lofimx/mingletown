# Can a model that hears audio tell a lively reading from a flat one, and
# write down what was really said? (Pali::Recital,
# plans/2026-12-25-insomnia-capharnaum.md.)
#
#   bin/rails runner script/pali/eval/recitals.rb -- <run directory> <voices directory> [model,model]
#
# Reads <voices directory>/<passage>-<how>.wav (computer voices, never
# players'), and writes recitals.md. How: flat, lively, beginner, or what
# shouldn't win: other (words), half (of it), silence.
out, voices, models = ARGV
abort "usage: recitals.rb -- <run directory> <voices directory> [models]" unless voices
config = Pali::TalkConfig.defaults
models = (models || config.offered.fetch("reading").keys.join(",")).split(",")
llm = Pali::Llm.configured(timeout: config.reading_timeout, account: Pali::CloudUsage::Account.new(service: "eval")) or abort "OpenRouter isn't configured"

jobs = Dir[File.join(voices, "*.wav")].sort.product(models)
rows = jobs.each_slice(12).flat_map do |slice|
  slice.map do |file, model|
    Thread.new do
      name = File.basename(file, ".wav")
      passage = Pali::Library.passage(name[/\A\w+/])
      call = llm.complete(model:, messages: Pali::Recital.messages(passage:, audio: File.binread(file)), schema: Pali::Recital::SCHEMA, schema_name: "reading",
                          **Pali::ModelParameters.filter(model, config.reading_options))
      { name:, model:, result: Pali::Recital.parse(call.content, passage:), ms: call.ms, cost: call.cost.to_f }
    rescue Pali::Llm::Error => e
      { name:, model:, error: e.message.first(120), ms: 0, cost: 0.0 }
    end
  end.map(&:value)
end

lines = [ "# Reading aloud", "", "| Model | Answered | Mean ms | Slowest ms | Cost ($) |", "|---|---|---|---|---|" ]
rows.group_by { it[:model] }.each { |m, r| lines << "| #{m} | #{r.count { it[:result] }}/#{r.size} | #{r.sum { it[:ms] } / r.size} | #{r.map { it[:ms] }.max} | #{format('%.4f', r.sum { it[:cost] })} |" }
lines += [ "", "| Reading | Model | Accuracy | Drama | Won | The crowd |", "|---|---|---|---|---|---|" ]
rows.sort_by { [ it[:name], it[:model] ] }.each do |r|
  v = r[:result]
  lines << "| #{r[:name]} | #{r[:model].split('/').last} | #{v ? "#{(v.accuracy * 100).round}% | #{v.drama} | #{v.won?} | #{v.comment}" : "#{r[:error]} | | |"} |"
end
File.write(File.join(out, "recitals.md"), "#{lines.join("\n")}\n")
puts lines
