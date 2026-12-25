# Can a model tell what a wobbly drawing is of? (For a dream-realm quest in
# which someone asks for a picture: plans/2026-12-25-insomnia-gallia.md.)
#
#   bin/rails runner script/pali/eval/drawings.rb -- <run directory> [model,model]
#
# Reads <run directory>/drawings/<what it is>.png (samples drawn by a script,
# never players' work), asks each model twice, and writes drawings.md.
WORDS = { "cat" => %w[ chat ], "fish" => %w[ poisson ], "flower" => %w[ fleur ], "goat" => %w[ chèvre chevre bouc ], "house" => %w[ maison ],
          "person" => %w[ personne bonhomme homme enfant fille garçon ], "rabbit" => %w[ lapin ], "scribble" => %w[ gribouillage gribouillis rien ],
          "sun" => %w[ soleil ], "tree" => %w[ arbre pommier ] }.freeze
SCHEMA = { type: "object", additionalProperties: false, required: %w[ what say ],
           properties: { what: { type: "string" }, say: { type: "string" } } }.freeze
ASK = "You are a friendly bunny. A visitor drew this for you. In `what`: the one French noun for what it shows (« gribouillage » if it's of nothing). " \
      "In `say`: one short, kind, very simple French sentence about it, for a complete beginner. Answer in JSON."

out = ARGV[0] or abort "usage: drawings.rb -- <run directory> [models]"
models = (ARGV[1] || "anthropic/claude-haiku-5.5,deepseek/deepseek-v4.1-flash-1214").split(",")
llm = Pali::Llm.configured(timeout: 60, account: Pali::CloudUsage::Account.new(service: "eval")) or abort "OpenRouter isn't configured"

jobs = Dir[File.join(out, "drawings/*.png")].sort.product(models, [ 1, 2 ])
rows = jobs.each_slice(4).flat_map do |slice|
  slice.map do |file, model, _|
    Thread.new do
      what = File.basename(file, ".png")
      image = { type: "image_url", image_url: { url: "data:image/png;base64,#{Base64.strict_encode64(File.binread(file))}" } }
      messages = [ { role: "user", content: [ { type: "text", text: ASK }, image ] } ]
      call = llm.complete(model:, messages:, schema: SCHEMA, schema_name: "drawing", max_tokens: 1000, reasoning: { effort: "low" })
      told = JSON.parse(call.content)
      { what:, model:, said: told["what"], say: told["say"], right: WORDS.fetch(what).any? { told["what"].to_s.downcase.include?(it) }, ms: call.ms, cost: call.cost.to_f }
    rescue Pali::Llm::Error, JSON::ParserError => e
      { what:, model:, said: "failed: #{e.message.first(80)}", say: "", right: false, ms: 0, cost: 0.0 }
    end
  end.map(&:value)
end

lines = [ "# Reading drawings", "", "| Model | Right | Mean ms | Cost ($) |", "|---|---|---|---|" ]
rows.group_by { it[:model] }.each { |m, r| lines << "| #{m} | #{r.count { it[:right] }}/#{r.size} | #{r.sum { it[:ms] } / r.size} | #{format('%.4f', r.sum { it[:cost] })} |" }
lines += [ "", "| Drawing | Model | It says | To the visitor |", "|---|---|---|---|" ]
rows.each { lines << "| #{it[:what]} | #{it[:model].split('/').last} | #{it[:said]}#{' ✗' unless it[:right]} | #{it[:say].to_s.tr("\n|", '  ')} |" }
File.write(File.join(out, "drawings.md"), "#{lines.join("\n")}\n")
puts lines
