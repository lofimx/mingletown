# How NPC conversations run (config/pali/conversations.yml): the model per
# language, call options, history and limits, with the models an admin chose
# instead (Pali::ModelChoice), read afresh each time. A value; tests swap it
# with .use.
Pali::TalkConfig = Data.define(:models, :summary_model, :judge_model, :drawing_model, :reading_model, :order_model, :offered, :routing,
                               :npc_options, :summary_options, :judge_options, :drawing_options, :reading_options, :order_options, :drawing_timeout, :reading_timeout, :order_timeout, :timeout, :summary_timeout, :history_turns,
                               :summarise_every, :max_message, :daily_messages, :pending_seconds) do
  def self.current = @current || defaults.choosing(Pali::ModelChoice.chosen)

  # As configured, whatever an admin chose.
  def self.defaults = @defaults ||= from(Rails.application.config_for("pali/conversations"))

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
        drawing_model: s.fetch("drawing_model"), reading_model: s.fetch("reading_model"), order_model: s.fetch("order_model"),
        offered: s.fetch("offered").transform_values { it.deep_stringify_keys.freeze }.freeze,
        routing: s.fetch("routing", {}).transform_values(&:deep_symbolize_keys).freeze,
        drawing_options: s.fetch("drawing_options", {}).deep_symbolize_keys, reading_options: s.fetch("reading_options", {}).deep_symbolize_keys,
        order_options: s.fetch("order_options", {}).deep_symbolize_keys, order_timeout: s.fetch("order_timeout"),
        drawing_timeout: s.fetch("drawing_timeout"), reading_timeout: s.fetch("reading_timeout"),
        npc_options: s.fetch("npc_options", {}).deep_symbolize_keys, summary_options: s.fetch("summary_options", {}).deep_symbolize_keys,
        judge_options: s.fetch("judge_options", {}).deep_symbolize_keys,
        timeout: s.fetch("timeout"), summary_timeout: s.fetch("summary_timeout"), history_turns: s.fetch("history_turns"), summarise_every: s.fetch("summarise_every"),
        max_message: s.fetch("max_message"), daily_messages: s.fetch("daily_messages"), pending_seconds: s.fetch("pending_seconds"))
  end

  def model_for(language) = models.fetch(language.code)

  # What to send +model+ with a call for +use+ (:npc, :judge, :summary or :order): the
  # use's options, those its hosts take, and which hosts to prefer.
  def call_options(use, model)
    options = Pali::ModelParameters.filter(model, public_send(:"#{use}_options"))
    routing.key?(model) ? options.merge(routing: routing[model]) : options
  end

  # With +chosen+ models (by Pali::ModelUse id) in place of the configured ones.
  def choosing(chosen)
    return self if chosen.empty?

    with(models: models.to_h { |code, model| [ code, chosen.fetch("npc_#{code}", model) ] }.freeze,
         summary_model: chosen.fetch("summary", summary_model), judge_model: chosen.fetch("judge", judge_model),
         drawing_model: chosen.fetch("drawing", drawing_model), reading_model: chosen.fetch("reading", reading_model),
         order_model: chosen.fetch("order", order_model))
  end
end
