# Two models side by side, as players get them: streamed, from hosts that keep
# nothing, within the time a reply is allowed (config/pali/conversations.yml),
# asked once more if the reply breaks the rules (as Pali::NpcTurn does). Two
# stronger models then grade each pair blind (A and B, in a random order).
#
#   bin/rails runner script/pali/eval/compare.rb -- OUT [--languages hi,pi,sa] [--max-cost 4.2] [--no-grades]
#
# Sends only the eval's own situations. Results go to OUT/{replies,verdicts,grades}.jsonl
# (a stopped run resumes) and OUT/compare.md. Needs config.x.openrouter (development).
require "optparse"
require_relative "lib/pali_eval"

MODELS = %w[ anthropic/claude-haiku-5.5 deepseek/deepseek-v4.1-flash-1214 ].freeze
GRADERS = %w[ anthropic/claude-sonnet-5.6 google/gemini-helium ].freeze
SCORES = %w[ grammar natural level glosses setting ].freeze
RUNS = 2       # replies per situation and model (the first is graded)
JUDGE_RUNS = 3
THREADS = 7

options = { languages: %w[ hi pi sa ], max_cost: 4.2 }
OptionParser.new do |o|
  o.on("--languages LIST", Array) { options[:languages] = it }
  o.on("--max-cost USD", Float) { options[:max_cost] = it }
  o.on("--no-grades") { options[:grades] = false }
end.parse!(ARGV)
OUT = ARGV.first or abort "usage: compare.rb -- OUT"
FileUtils.mkdir_p(OUT)

dir = PaliEval::DIR
situations = PaliEval::Situation.load(YAML.load_file(File.join(dir, "situations.yml"))).select { it.id.match?(/\A[am]/) && it.id <= "m20" }
cases = YAML.load_file(File.join(dir, "judge_cases.yml")) # in every language: one model judges them all
known = PaliEval::KnownWords.new(YAML.load_file(File.join(dir, "known_words.yml")))
config = Pali::TalkConfig.defaults
account = Pali::CloudUsage::Account.new(service: "eval")
FAST = Pali::Llm.configured(timeout: config.timeout, account:) or abort "OpenRouter isn't configured"
GRADING = Pali::Llm.new(client: Pali::OpenRouter.configured(timeout: 120, account:), private: false)
Pali::Persona.all
[ Pali::Reply, Pali::ReplyStream, Pali::Judge, Pali::Prompt, Pali::Learner, Pali::ModelParameters, Pali::CloudUsage ].each(&:name)

LOCK = Mutex.new
def path(name) = File.join(OUT, "#{name}.jsonl")
def load(name) = File.exist?(path(name)) ? File.readlines(path(name)).map { JSON.parse(it) } : []
$spent = %w[ replies verdicts grades ].sum { |name| load(name).sum { it["cost"].to_f } }

# Runs the block for each job not done yet, a few at a time, keeping what it returns.
each_job = lambda do |name, jobs, &work|
  done = load(name).to_set { it["id"] }
  queue = Queue.new
  jobs.reject { done.include?(it[:id]) }.each { queue << it }
  Array.new(THREADS) do
    Thread.new do
      while $spent < options[:max_cost] && (job = queue.pop(true) rescue nil)
        result = begin
          work.(job)
        rescue Pali::Llm::Error => e
          warn "#{name} #{job[:id]}: #{e.message}"
          next
        end
        LOCK.synchronize do
          $spent += result[:cost].to_f
          File.open(path(name), "a") { it.puts({ **job.except(:subject, :messages), **result }.to_json) }
        end
      end
    end
  end.each(&:join)
  puts format("%s: %d kept, $%.3f spent so far", name, load(name).size, $spent)
end

prompt = lambda do |situation, language|
  Pali::Prompt.messages(language:, persona: situation.persona, learner: known.learner(language, situation.level),
                        history: situation.history(language), player: situation.player(language), scene: situation.scene)
end
languages = options[:languages].map { Pali::Language.fetch(it) }
pairs = situations.flat_map { |s| (s.languages & languages).map { |l| [ s, l ] } }

replies = (1..RUNS).flat_map do |run|
  pairs.flat_map { |s, l| MODELS.map { |m| { id: "#{s.id}.#{l.code}.#{run}.#{m}", situation: s.id, language: l.code, run:, model: m, subject: [ s, l ] } } }
end
each_job.("replies", replies) do |job|
  situation, language = job[:subject]
  messages = prompt.(situation, language)
  schema = Pali::Reply.schema(language)
  sent = config.call_options(:npc, job[:model])
  started = Process.clock_gettime(Process::CLOCK_MONOTONIC)
  since = -> { ((Process.clock_gettime(Process::CLOCK_MONOTONIC) - started) * 1000).round }
  first = nil
  cost = 0.0
  status, reply, errors = "puzzled", nil, []
  begin
    words = Pali::ReplyStream.new
    answer = FAST.stream(model: job[:model], messages:, schema:, **sent) { |piece| first ||= since.() if words.feed(piece).any? }
    cost += answer.cost.to_f
    reply = Pali::Reply.parse(answer.content, language:)
    status = "ok" if reply.valid?
    errors = reply.errors
    messages += [ { role: "assistant", content: answer.content }, { role: "user", content: format(Pali::NpcTurn::RETRY, errors.join("; ")) } ]
  rescue Pali::Llm::Error => e
    errors = [ e.message ]
    status = "timed out" if e.timed_out?
  end
  if status == "puzzled"
    begin
      answer = FAST.complete(model: job[:model], messages:, schema:, **sent)
      cost += answer.cost.to_f
      reply = Pali::Reply.parse(answer.content, language:)
      status = "retried" if reply.valid?
    rescue Pali::Llm::Error => e
      errors += [ e.message ]
    end
  end
  told = { text: reply.text, gesture: reply.gesture, words: reply.words, heard: reply.heard, events: reply.events } if reply&.valid?
  { status:, errors:, first_ms: first, ms: since.(), cost:, reply: told }
end

verdicts = (1..JUDGE_RUNS).flat_map { |run| cases.flat_map { |c| MODELS.map { |m| { id: "#{c["id"]}.#{run}.#{m}", language: c["language"], model: m, subject: c } } } }
each_job.("verdicts", verdicts) do |job|
  kase = job[:subject]
  messages = Pali::Judge.messages(language: Pali::Language.fetch(kase["language"]), rubric: kase["rubric"], transcript: kase["transcript"].map { it.transform_keys(&:to_sym) })
  answer = FAST.complete(model: job[:model], messages:, schema: Pali::Judge::SCHEMA, schema_name: "verdict", **config.call_options(:judge, job[:model]))
  verdict = Pali::Judge.parse(answer.content)
  { right: verdict&.done == kase["done"], reason: verdict&.reason, ms: answer.ms, cost: answer.cost }
end

marks = { type: "object", properties: SCORES.to_h { [ it, { type: "integer", enum: [ 1, 2, 3, 4, 5 ] } ] }.merge("mistakes" => { type: "string" }),
          required: [ *SCORES, "mistakes" ], additionalProperties: false }
grade_schema = { type: "object", properties: { a: marks, b: marks }, required: %w[ a b ], additionalProperties: false }
guide = File.read(File.join(dir, "GRADING.md"))[/## The scores.*?(?=\nPlease also)/m]
answered = load("replies").select { it["run"] == 1 && it["reply"] }.group_by { [ it["situation"], it["language"] ] }.select { |_, list| list.size == 2 }
by_id = situations.index_by(&:id)
grades = answered.flat_map do |(id, code), list|
  GRADERS.map do |grader|
    next [] if options[:grades] == false

    order = list.sort_by { it["model"] }.shuffle(random: Random.new(Zlib.crc32("#{id}#{code}#{grader}")))
    { id: "#{id}.#{code}.#{grader}", situation: id, language: code, grader:, order: order.map { it["model"] }, subject: order }
  end.flatten
end
each_job.("grades", grades) do |job|
  situation, language = by_id.fetch(job[:situation]), Pali::Language.fetch(job[:language])
  shown = job[:subject].zip(%w[ A B ]).map { |r, label| "## Reply #{label}\n#{r["reply"].slice("text", "gesture", "words", "events").to_json}" }.join("\n\n")
  text = <<~TEXT
    You are an expert in #{language.name}, grading replies by characters in a language-learning game.
    Learners are at level #{situation.level} (1 = complete beginner, 3 = can manage simple conversations).
    Grade each reply on its own merits, strictly and precisely. In "mistakes", name each real language error with its correction, briefly ("" if none).

    #{guide}

    # The situation
    Character: #{situation.persona.name(language)}, #{situation.persona.era.key} #{situation.persona.region.key}
    Scene: #{situation.scene}
    Earlier turns: #{situation.history(language).to_json}
    Learner says: #{situation.player(language)}
    Deliberate mistake: #{situation.error || "none"}
    What to look for: #{situation.look_for}

    #{shown}
  TEXT
  sent = Pali::ModelParameters.filter(job[:grader], { max_tokens: 4000, reasoning: { effort: "low" } })
  answer = GRADING.complete(model: job[:grader], messages: [ { role: "user", content: text } ], schema: grade_schema, schema_name: "grades", **sent)
  found = JSON.parse(answer.content) rescue raise(Pali::Llm::Error.new("grades aren't JSON", retryable: true))
  { marks: job[:order].zip(found.values_at("a", "b")).to_h, cost: answer.cost }
end

mean = ->(list) { list.empty? ? 0 : list.sum.to_f / list.size }
mark = ->(list) { list.empty? ? "–" : format("%.2f", mean.(list)) }
at = ->(list, p) { list.sort[((list.size - 1) * p).round] || 0 }
lines = [ "# #{MODELS.join(" against ")}", "", "| Language | Model | Replies | Ok | Retried | Puzzled or timed out | First word, median | Whole reply, median | p90 | Cost each | Quality (of 5) | #{SCORES.join(" | ")} | Judge right |", "|#{"---|" * (12 + SCORES.size)}" ]
languages.each do |language|
  MODELS.each do |model|
    mine = load("replies").select { it["language"] == language.code && it["model"] == model }
    judged = load("verdicts").select { it["language"] == language.code && it["model"] == model }
    given = load("grades").select { it["language"] == language.code }.map { it["marks"].fetch(model) }
    status = mine.map { it["status"] }.tally
    lines << "| " + [ language.name, model.split("/").last, mine.size, status["ok"].to_i, status["retried"].to_i, status["puzzled"].to_i + status["timed out"].to_i,
                      at.(mine.filter_map { it["first_ms"] }, 0.5), at.(mine.map { it["ms"] }, 0.5), at.(mine.map { it["ms"] }, 0.9), format("$%.5f", mean.(mine.map { it["cost"] })),
                      mark.(given.flat_map { it.values_at(*SCORES) }), *SCORES.map { |s| mark.(given.map { it[s] }) },
                      "#{judged.count { it["right"] }}/#{judged.size}" ].join(" | ") + " |"
  end
end
MODELS.each { |m| load("verdicts").select { it["model"] == m }.then { |list| lines << "" << "Judge, all languages, #{m}: #{list.count { it["right"] }} of #{list.size}, median #{at.(list.map { it["ms"] }, 0.5)} ms." } }
lines += [ "", format("Spent: $%.2f. Times in ms. Quality: the mean of the five marks, from %s.", $spent, GRADERS.join(" and ")) ]
File.write(File.join(OUT, "compare.md"), lines.join("\n") + "\n")
puts lines
