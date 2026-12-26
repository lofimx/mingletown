# What the Pali world uses cloud models for, each with its configured model
# (its default) and the ones an admin may switch it to
# (config/pali/conversations.yml "offered"): a short list, so that a typing
# mistake can't silence everyone. Pure, but for reading the configuration.
Pali::ModelUse = Data.define(:id, :name, :default, :offered) do
  def self.all
    config = Pali::TalkConfig.defaults
    [
      *Pali::Language.all.map { new(id: "npc_#{it.code}", name: "People, in #{it.name}", default: config.model_for(it), offered: config.offered.fetch("talk")) },
      new(id: "judge", name: "Judging quests", default: config.judge_model, offered: config.offered.fetch("talk")),
      new(id: "summary", name: "People's memories", default: config.summary_model, offered: config.offered.fetch("talk")),
      new(id: "cleanup", name: "Speech lab clean-up", default: Pali::Speech::Config.current.default_cleanup_model, offered: config.offered.fetch("talk")),
      new(id: "drawing", name: "Looking at drawings", default: config.drawing_model, offered: config.offered.fetch("drawing")),
      new(id: "reading", name: "Listening to reading aloud", default: config.reading_model, offered: config.offered.fetch("reading")),
      new(id: "order", name: "Taking food orders", default: config.order_model, offered: config.offered.fetch("talk"))
    ]
  end

  def self.find(id) = all.find { it.id == id.to_s }

  def offers?(model) = offered.key?(model.to_s)

  # What +model+ is called.
  def name_of(model) = offered.fetch(model, model)
end
