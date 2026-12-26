require "test_helper"

class Pali::ModelChoiceTest < ActiveSupport::TestCase
  DEEPSEEK = "deepseek/deepseek-v4.1-flash-1214"

  test "every use's default is one it offers" do
    Pali::ModelUse.all.each { |use| assert use.offers?(use.default), "#{use.id}: #{use.default}" }
  end

  test "a choice counts from the next call, for its own use only" do
    before = Pali::TalkConfig.current
    choose("judge")
    choose("cleanup")
    after = Pali::TalkConfig.current
    assert_equal DEEPSEEK, after.judge_model
    assert_equal before.summary_model, after.summary_model
    assert_equal DEEPSEEK, Pali::Speech::Config.current.cleanup_model
  end

  test "a model that's no longer offered no longer counts" do
    Pali::ModelChoice.new(use: "judge", model: "vendor/gone").save!(validate: false)
    assert_equal Pali::TalkConfig.defaults.judge_model, Pali::TalkConfig.current.judge_model
  end

  test "drawings are looked at by DeepSeek, and people speak through Haiku, until someone says otherwise" do
    assert_equal DEEPSEEK, Pali::TalkConfig.current.drawing_model
    assert_equal [ "anthropic/claude-haiku-5.5" ], Pali::TalkConfig.current.models.values.uniq
  end

  private

  def choose(use) = Pali::ModelChoice.choose(Pali::ModelUse.find(use), DEEPSEEK, by: "Ada")
end
