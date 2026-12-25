# How NPC conversations run (config/pali/conversations.yml): the model per
# language, call options, history and limits. A value; tests swap it with
# .use.
Pali::TalkConfig = Data.define(:models, :summary_model, :judge_model, :npc_options, :summary_options, :judge_options, :timeout, :summary_timeout, :history_turns,
                               :summarise_every, :max_message, :daily_messages, :monthly_ceiling, :pending_seconds) do
  def self.current = @current ||= from(Rails.application.config_for("pali/conversations"))

  # Runs the block with +config+ in place of the current one (tests).
  def self.use(config)
    saved, @current = @current, config
    yield
  ensure
    @current = saved
  end

  def self.from(settings)
    s = settings.to_h.deep_stringify_keys
    new(models: s.fetch("models").freeze, summary_model: s.fetch("summary_model"), judge_model: s.fetch("judge_model"),
        npc_options: s.fetch("npc_options", {}).deep_symbolize_keys, summary_options: s.fetch("summary_options", {}).deep_symbolize_keys,
        judge_options: s.fetch("judge_options", {}).deep_symbolize_keys,
        timeout: s.fetch("timeout"), summary_timeout: s.fetch("summary_timeout"), history_turns: s.fetch("history_turns"), summarise_every: s.fetch("summarise_every"),
        max_message: s.fetch("max_message"), daily_messages: s.fetch("daily_messages"), monthly_ceiling: s.fetch("monthly_ceiling").to_f,
        pending_seconds: s.fetch("pending_seconds"))
  end

  def model_for(language) = models.fetch(language.code)
end
