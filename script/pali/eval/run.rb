# Runs the Pali phase 0 eval against OpenRouter (plans/2026-12-24-pali-first-pass.md).
#
#   bin/rails runner script/pali/eval/run.rb -- --dry-run      # counts, cost estimate, one prompt; no calls
#   bin/rails runner script/pali/eval/run.rb                   # everything (resumes a stopped run)
#   bin/rails runner script/pali/eval/run.rb -- --only a01,m05 --models anthropic/claude-haiku-5.5
#
# Results are appended to <out>/results.jsonl, one line per job, so a stopped
# run resumes where it left off. When the run ends, report.rb writes the
# grading sheets and the summary. Needs config.x.openrouter (development).
require "optparse"
require_relative "lib/pali_eval"
require_relative "report"

options = { out: Rails.root.join("doc/bort/research/pali-eval-#{Date.current.iso8601}").to_s, max_cost: 15.0 }
OptionParser.new do |o|
  o.on("--out DIR", "where results go") { options[:out] = it }
  o.on("--models LIST", Array, "model ids (default: config.yml)") { options[:models] = it }
  o.on("--only LIST", Array, "situation or judge-case ids") { options[:only] = it }
  o.on("--limit N", Integer, "at most N jobs") { options[:limit] = it }
  o.on("--max-cost USD", Float, "stop starting calls past this spend (default 15)") { options[:max_cost] = it }
  o.on("--dry-run", "count jobs, estimate cost, print one prompt; no calls") { options[:dry_run] = true }
end.parse!(ARGV)

dir = PaliEval::DIR
config = YAML.load_file(File.join(dir, "config.yml"))
situations = PaliEval::Situation.load(YAML.load_file(File.join(dir, "situations.yml")))
judge_cases = YAML.load_file(File.join(dir, "judge_cases.yml"))
known = PaliEval::KnownWords.new(YAML.load_file(File.join(dir, "known_words.yml")))
models = options[:models] || config.fetch("models")

if options[:only]
  situations = situations.select { options[:only].include?(it.id) }
  judge_cases = judge_cases.select { options[:only].include?(it["id"]) }
end

FileUtils.mkdir_p(options[:out])
results_path = File.join(options[:out], "results.jsonl")
done = File.exist?(results_path) ? File.readlines(results_path).map { JSON.parse(it)["id"] } : []
jobs = PaliEval::Jobs.pending(PaliEval::Jobs.build(situations:, judge_cases:, models:), done:)
jobs = jobs.first(options[:limit]) if options[:limit]

npc_messages = lambda do |job|
  situation = job.subject
  Pali::Prompt.messages(language: job.language, persona: situation.persona, learner: known.learner(job.language, situation.level),
                        history: situation.history(job.language), player: situation.player(job.language), scene: situation.scene)
end

judge_messages = lambda do |job|
  kase = job.subject
  Pali::Judge.messages(language: job.language, rubric: kase["rubric"], transcript: kase["transcript"].map { it.transform_keys(&:to_sym) })
end

# OpenRouter's public model list (no key needed): prices and the parameters each model accepts.
catalogue = JSON.parse(Net::HTTP.get(URI("https://openrouter.ai/api/v1/models")))["data"].index_by { it["id"] }
call_options = ->(kind, model) { PaliEval.supported(config.fetch(kind), catalogue.dig(model, "supported_parameters") || []) }

if options[:dry_run]
  prices = catalogue
  estimate = jobs.sum do |job|
    pricing = prices.dig(job.model, "pricing") or next 0
    chars = (job.kind == :npc ? npc_messages : judge_messages).(job).sum { it[:content].size }
    output = job.kind == :npc ? 900 : 60
    (chars / 3.0) * pricing["prompt"].to_f + output * pricing["completion"].to_f
  end
  unknown = models.reject { prices.key?(it) }
  puts "#{jobs.size} jobs pending (#{done.size} done) in #{options[:out]}"
  puts jobs.group_by(&:model).map { |model, list| "  #{model}: #{list.size}" }
  puts "Unknown on OpenRouter: #{unknown.join(", ")}" if unknown.any?
  puts format("Estimated cost: about $%.2f (one attempt each; retries add to it)", estimate)
  if (first = jobs.find { it.kind == :npc })
    puts "", "First prompt (#{first.id}):", ""
    npc_messages.(first).each { puts "--- #{it[:role]} ---", it[:content], "" }
  end
  exit
end

llm = Pali::Llm.configured(timeout: config.fetch("timeout"), account: Pali::CloudUsage::Account.new(service: "eval")) or abort "OpenRouter isn't configured (config.x.openrouter)"
Pali::Persona.all # load before the threads start
[ Pali::Reply, Pali::Judge, Pali::Prompt, Pali::Learner ].each(&:name)

# One call, retrying what's worth retrying (rate limits, provider errors).
call = lambda do |**args|
  waits = [ 2, 8, 30 ]
  begin
    llm.complete(**args)
  rescue Pali::Llm::Error => e
    raise unless e.retryable? && (wait = waits.shift)

    sleep wait
    retry
  end
end

attempt_record = ->(completion, errors) { completion.to_h.merge(valid: errors.empty?, errors:) }

run_npc = lambda do |job|
  npc = call_options.("npc", job.model)
  messages = npc_messages.(job)
  attempts = []
  reply = nil
  2.times do # one retry when the reply breaks the rules
    completion = call.(model: job.model, messages:, schema: Pali::Reply.schema(job.language), **npc)
    reply = Pali::Reply.parse(completion.content, language: job.language)
    attempts << attempt_record.(completion, reply.errors)
    break if reply.valid?

    messages += [ { role: "assistant", content: completion.content },
                  { role: "user", content: "That reply broke the rules: #{reply.errors.join("; ")}. Answer again, with JSON only, following the schema." } ]
  end
  { reply: { text: reply.text, words: reply.words, heard: reply.heard, gesture: reply.gesture, events: reply.events },
    valid: reply.valid?, errors: reply.errors, attempts: }
end

run_judge = lambda do |job|
  completion = call.(model: job.model, messages: judge_messages.(job), schema: Pali::Judge::SCHEMA, schema_name: "verdict",
                     **call_options.("judge", job.model))
  verdict = Pali::Judge.parse(completion.content)
  { expected: job.subject["done"], verdict: verdict&.done, reason: verdict&.reason, correct: verdict&.done == job.subject["done"],
    ms: completion.ms, cost: completion.cost, content: completion.content }
end

queue = Queue.new
jobs.each { queue << it }
lock = Mutex.new
spent = 0.0
finished = 0
stopped = false

workers = Array.new(config.fetch("concurrency")) do
  Thread.new do
    while (job = queue.pop(true) rescue nil)
      break if lock.synchronize { stopped ||= spent >= options[:max_cost] }

      base = { id: job.id, kind: job.kind, language: job.language.code, model: job.model }
      base[job.kind == :npc ? :situation : :case] = job.kind == :npc ? job.subject.id : job.subject["id"]
      base[:level] = job.subject.level if job.kind == :npc
      result = begin
        base.merge(job.kind == :npc ? run_npc.(job) : run_judge.(job))
      rescue Pali::Llm::Error => e
        base.merge(failed: e.message, attempts: [])
      end
      cost = job.kind == :npc ? Array(result[:attempts]).sum { it[:cost].to_f } : result[:cost].to_f

      lock.synchronize do
        spent += cost
        finished += 1
        File.open(results_path, "a") { it.puts(result.to_json) } unless result[:failed] # failed jobs run again next time
        status = result[:failed] ? "FAILED #{result[:failed]}" : (job.kind == :npc ? (result[:valid] ? "valid" : "invalid") : (result[:correct] ? "right" : "wrong"))
        puts format("[%d/%d] %s: %s ($%.4f, total $%.2f)", finished, jobs.size, job.id, status, cost, spent)
      end
    end
  end
end
workers.each(&:join)

puts "Stopped at the spending cap ($#{options[:max_cost]}); run again to continue." if stopped
PaliEval::Report.write(options[:out], situations: PaliEval::Situation.load(YAML.load_file(File.join(dir, "situations.yml"))), known:)
puts "Report: #{options[:out]}"
