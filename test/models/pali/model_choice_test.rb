require "test_helper"

class Pali::ModelChoiceTest < ActiveSupport::TestCase
  HAIKU, DEEPSEEK = "anthropic/claude-haiku-5.5", "deepseek/deepseek-v4.1-flash-1214"

  test "every use's default is one it offers" do
    Pali::ModelUse.all.each { |use| assert use.offers?(use.default), "#{use.id}: #{use.default}" }
  end

  test "a choice counts from the next call, for its own use only" do
    before = Pali::TalkConfig.current
    choose("judge", HAIKU)
    choose("cleanup")
    after = Pali::TalkConfig.current
    assert_equal HAIKU, after.judge_model
    assert_equal before.summary_model, after.summary_model
    assert_equal DEEPSEEK, Pali::Speech::Config.current.cleanup_model
  end

  test "a model that's no longer offered no longer counts" do
    Pali::ModelChoice.new(use: "judge", model: "vendor/gone").save!(validate: false)
    assert_equal Pali::TalkConfig.defaults.judge_model, Pali::TalkConfig.current.judge_model
  end

  test "DeepSeek speaks for everyone, judges, remembers and looks at drawings, until someone says otherwise" do
    config = Pali::TalkConfig.current
    assert_equal [ DEEPSEEK ], [ *config.models.values, config.judge_model, config.summary_model, config.drawing_model ].uniq
  end

  test "DeepSeek's calls prefer its fast, cheap hosts; another model's go as they always did" do
    config = Pali::TalkConfig.defaults
    %i[ npc judge summary ].each { assert_equal "throughput", config.call_options(it, DEEPSEEK).dig(:routing, :sort) }
    assert_equal config.npc_options, config.call_options(:npc, HAIKU)
  end

  private

  def choose(use, model = DEEPSEEK) = Pali::ModelChoice.choose(Pali::ModelUse.find(use), model, by: "Ada")
end
