# The Pali phase 0 eval's functional core: situations, jobs, learners,
# grading sheets and the summary. No I/O here: run.rb and report.rb read and
# write files and call OpenRouter.
module PaliEval
  DIR = File.expand_path("..", __dir__)

  # The call options (from config.yml) a model's providers accept, by
  # OpenRouter's supported_parameters for that model.
  def self.supported(options, parameters)
    options.select { |name, _| parameters.include?(name.to_s) }.transform_keys(&:to_sym)
  end

  # One scene to play in each language its NPC speaks.
  class Situation
    attr_reader :id, :era, :npc, :level, :scene, :look_for, :error, :events

    def self.load(by_era) = by_era.flat_map { |era, list| list.map { new(era, it) } }

    def initialize(era, data)
      @era = Pali::Era.fetch(era)
      @id, @npc, @level, @scene, @look_for, @error = data.values_at("id", "npc", "level", "scene", "look_for", "error")
      @player = data.fetch("player")
      @history = data["history"] || {}
      @events = data["events"] || []
    end

    def languages = persona.languages

    def persona = Pali::Persona.fetch(npc)

    def english? = @player.key?("en")

    def player(language) = @player["en"] || @player.fetch(language.code)

    def history(language)
      Array(@history[language.code]).map { { player: it.fetch("player"), npc: it.fetch("npc") } }
    end
  end

  Job = Data.define(:id, :kind, :subject, :language, :model)

  module Jobs
    module_function

    def build(situations:, judge_cases:, models:)
      npc = situations.flat_map do |situation|
        situation.languages.flat_map do |language|
          models.map { Job.new(id: "#{situation.id}.#{language.code}.#{it}", kind: :npc, subject: situation, language:, model: it) }
        end
      end
      judge = judge_cases.flat_map do |kase|
        models.map { Job.new(id: "#{kase.fetch("id")}.#{it}", kind: :judge, subject: kase, language: Pali::Language.fetch(kase.fetch("language")), model: it) }
      end
      npc + judge
    end

    def pending(jobs, done:)
      done = done.to_set
      jobs.reject { done.include?(it.id) }
    end
  end

  # known_words.yml: language code => level => lemmas.
  class KnownWords
    RECENT = 3

    def initialize(by_language) = @by_language = by_language

    def known(language, level)
      levels = @by_language.fetch(language.code)
      levels.keys.map(&:to_i).sort.select { it <= level }.flat_map { levels[it] || levels[it.to_s] }
    end

    def learner(language, level)
      levels = @by_language.fetch(language.code)
      own = levels[level] || levels[level.to_s] || []
      Pali::Learner.new(level:, known: known(language, level), recent: own.last(RECENT))
    end
  end

  module Csv
    module_function

    def dump(rows) = "\uFEFF" + rows.map { |row| row.map { cell(it) }.join(",") + "\r\n" }.join

    def cell(value)
      text = value.to_s
      text.match?(/[",\r\n]/) ? "\"#{text.gsub('"', '""')}\"" : text
    end
  end

  # A blind grading sheet for one language: one row per reply, the models'
  # replies to a situation shuffled and labelled A, B, …; the key (which
  # label is which model) is kept apart, for unblinding after grading.
  class Sheet
    SCORES = [ "Grammar (1–5)", "Natural and in character (1–5)", "Right level (1–5)", "Glosses correct (1–5)", "True to the setting (1–5)", "Notes" ].freeze
    HEADER = [ "Row", "Situation", "Level", "NPC", "Scene", "Earlier turns", "Learner says", "Deliberate mistake", "What to look for",
               "Reply", "NPC says", "Gesture", "Glosses", "Automatic checks", *SCORES ].freeze

    def initialize(results:, situations:, language:, seed:)
      @situations = situations.index_by(&:id)
      @language = language
      @random = Random.new(seed)
      @graded = results.select { it["kind"] == "npc" && it["language"] == language.code && it["reply"] }
                       .group_by { it["situation"] }
                       .sort_by { |id, _| id }
                       .flat_map { |_, replies| replies.sort_by { it["model"] }.shuffle(random: @random).each_with_index.map { |r, i| [ r, ("A".ord + i).chr ] } }
    end

    def rows
      [ HEADER, *@graded.each_with_index.map { |(result, label), i| row(i + 1, result, label) } ]
    end

    def key
      [ %w[ Row Situation Reply Model ], *@graded.each_with_index.map { |(result, label), i| [ i + 1, result["situation"], label, result["model"] ] } ]
    end

    private

    def row(number, result, label)
      situation = @situations.fetch(result["situation"])
      reply = result["reply"]
      earlier = situation.history(@language).map { "Learner: #{it[:player]}\nNPC: #{it[:npc]}" }.join("\n")
      glosses = Array(reply["words"]).map { "#{it["lemma"]} = #{it["gloss"]}#{" (#{it["grammar"]})" if it["grammar"].present?}" }.join("; ")
      [ number, situation.id, situation.level, situation.persona.name(@language), situation.scene, earlier, situation.player(@language),
        situation.error, situation.look_for, label, reply["text"], reply["gesture"], glosses, Array(result["errors"]).join("; "),
        *Array.new(SCORES.size) ]
    end
  end

  # Automatic measures per model and language (and the judge's accuracy):
  # what needs no grader.
  class Summary
    def initialize(results:, situations:, known:)
      @results = results
      @situations = situations.index_by(&:id)
      @known = known
    end

    def rows
      npc = @results.select { it["kind"] == "npc" }
      npc.group_by { [ it["model"], it["language"] ] }.sort.map { |(model, code), list| row(model, Pali::Language.fetch(code), list) }
    end

    def judge_rows
      @results.select { it["kind"] == "judge" }.group_by { it["model"] }.sort.map do |model, list|
        { model:, cases: list.size, accuracy: share(list) { it["correct"] }, mean_ms: mean(list.map { it["ms"] }), cost: list.sum { it["cost"].to_f } }
      end
    end

    def to_markdown
      lines = [ "## Replies", "",
                "| Model | Language | Replies | Valid first try | Valid after retry | Failed calls | Mean ms | p90 ms | Cost ($) | Words per reply | New-word share | Event recall |",
                "|---|---|---|---|---|---|---|---|---|---|---|---|" ]
      lines += rows.map do |r|
        "| #{r[:model]} | #{r[:language].name} | #{r[:replies]} | #{pct(r[:valid_first_try])} | #{pct(r[:valid])} | #{r[:failed]} | #{r[:mean_ms]} | #{r[:p90_ms]} | " \
          "#{format("%.4f", r[:cost])} | #{r[:words_per_reply]} | #{pct(r[:new_word_share])} | #{pct(r[:event_recall])} |"
      end
      lines += [ "", "## Judge", "", "| Model | Cases | Accuracy | Mean ms | Cost ($) |", "|---|---|---|---|---|" ]
      lines += judge_rows.map { "| #{it[:model]} | #{it[:cases]} | #{pct(it[:accuracy])} | #{it[:mean_ms]} | #{format("%.4f", it[:cost])} |" }
      lines.join("\n") + "\n"
    end

    private

    def row(model, language, list)
      answered = list.select { it["attempts"].present? }
      valid = answered.select { it["valid"] }
      words = valid.flat_map { |r| Array(r.dig("reply", "words")).map { [ it["lemma"], r["level"] ] } }
      new_words = words.count { |lemma, level| !@known.known(language, level).include?(lemma) }
      expecting = valid.select { @situations[it["situation"]]&.events.present? }
      firsts = answered.map { it["attempts"].first["ms"] }

      { model:, language:, replies: list.size, failed: list.size - answered.size,
        valid_first_try: share(answered) { it["attempts"].first["valid"] }, valid: share(answered) { it["valid"] },
        mean_ms: mean(firsts), p90_ms: percentile(firsts, 0.9),
        cost: list.sum { |r| Array(r["attempts"]).sum { it["cost"].to_f } },
        words_per_reply: valid.empty? ? nil : (words.size.to_f / valid.size).round(1),
        new_word_share: words.empty? ? nil : new_words.to_f / words.size,
        event_recall: event_recall(expecting) }
    end

    def event_recall(results)
      expected = results.flat_map { |r| @situations[r["situation"]].events.map { [ r, it ] } }
      return nil if expected.empty?

      share(expected) { |r, type| Array(r.dig("reply", "events")).any? { it["type"] == type } }
    end

    def share(list, &) = list.empty? ? nil : list.count(&).to_f / list.size

    def mean(numbers) = numbers.empty? ? nil : (numbers.sum.to_f / numbers.size).round

    def percentile(numbers, p) = numbers.empty? ? nil : numbers.sort[((numbers.size - 1) * p).ceil]

    def pct(value) = value.nil? ? "–" : "#{(value * 100).round}%"
  end
end
