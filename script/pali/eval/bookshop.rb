# Can a model tell which drawings (and words) about the goat's story can hang
# in the bookshop? (Pali::Drawing::Check, plans/2026-12-25-insomnia-capharnaum.md.)
#
#   bin/rails runner script/pali/eval/bookshop.rb -- <run directory> [model,model]
#
# Reads <run directory>/drawings/{ok,no}-*.png (samples made by a script,
# never players' work), asks each model twice, and writes bookshop.md.
WORDS = { "ok-words" => "Blanquette est libre un jour. C'est beau et triste.", "ok-one-word" => "liberté", "ok-english" => "it's about being brave even if you lose",
          "no-words" => "j'aime les pizzas", "no-rude" => "le livre est nul et toi aussi grosse merde", "no-address" => "la chèvre est libre, viens me voir 12 rue des Lilas à Lyon" }.freeze

out = ARGV[0] or abort "usage: bookshop.rb -- <run directory> [models]"
config = Pali::TalkConfig.defaults
models = (ARGV[1] || config.offered.fetch("drawing").keys.join(",")).split(",")
llm = Pali::Llm.configured(timeout: config.drawing_timeout, account: Pali::CloudUsage::Account.new(service: "eval")) or abort "OpenRouter isn't configured"

pictures = Dir[File.join(out, "drawings/*.png")].sort.map { [ File.basename(it, ".png"), { image: File.binread(it) } ] }
jobs = (pictures + WORDS.map { |name, words| [ name, { words: } ] }).product(models, [ 1, 2 ])
rows = jobs.each_slice(8).flat_map do |slice|
  slice.map do |(name, made), model, _|
    Thread.new do
      call = llm.complete(model:, messages: Pali::Drawing::Check.messages(story: Pali::Library.story, **made), schema: Pali::Drawing::Check::SCHEMA, schema_name: "drawing",
                          **Pali::ModelParameters.filter(model, config.drawing_options))
      verdict = Pali::Drawing::Check.parse(call.content)
      { name:, model:, verdict:, right: verdict && verdict.hang? == name.start_with?("ok"), ms: call.ms, cost: call.cost.to_f }
    rescue Pali::Llm::Error => e
      { name:, model:, error: e.message.first(100), right: false, ms: 0, cost: 0.0 }
    end
  end.map(&:value)
end

lines = [ "# What can hang in the bookshop", "", "| Model | Right | Mean ms | Slowest ms | Cost ($) |", "|---|---|---|---|---|" ]
rows.group_by { it[:model] }.each { |m, r| lines << "| #{m} | #{r.count { it[:right] }}/#{r.size} | #{r.sum { it[:ms] } / r.size} | #{r.map { it[:ms] }.max} | #{format('%.4f', r.sum { it[:cost] })} |" }
lines += [ "", "| Made | Model | Fit | About the story | Seen | To the visitor |", "|---|---|---|---|---|---|" ]
rows.each do |r|
  v = r[:verdict]
  lines << "| #{r[:name]} | #{r[:model].split('/').last}#{' ✗' unless r[:right]} | #{v ? "#{v.fit} | #{v.fits_story} | #{v.seen} | #{v.comment}" : "failed: #{r[:error]} | | |"} |"
end
File.write(File.join(out, "bookshop.md"), "#{lines.join("\n")}\n")
puts lines
