require "test_helper"

class Pali::AdminModelsTest < ActionDispatch::IntegrationTest
  HAIKU, DEEPSEEK = "anthropic/claude-haiku-5.5", "deepseek/deepseek-v4.1-flash-1214"

  setup do
    claimed("Ada").update!(admin: true)
    claimed("Pat")
  end

  test "hidden from everyone but admins, who alone can switch" do
    log_in "Pat", password: "hunter2hunter2"
    get pali_admin_models_path
    assert_response :not_found
    patch pali_admin_models_path, params: { use: "npc_fr", model: DEEPSEEK }
    assert_response :not_found
    assert_empty Pali::ModelChoice.all
  end

  test "an admin switches French to another model, and back" do
    log_in "Ada", password: "hunter2hunter2"
    get pali_admin_models_path
    assert_select "#model-npc_fr option[selected]", text: "DeepSeek v4.1 Flash (open weights): the default"

    patch pali_admin_models_path, params: { use: "npc_fr", model: HAIKU }
    follow_redirect!
    assert_select "#model-npc_fr option[selected]", text: /Haiku/
    assert_equal HAIKU, Pali::TalkConfig.current.model_for(Pali::Language.fetch("fr"))
    assert_equal DEEPSEEK, Pali::TalkConfig.current.model_for(Pali::Language.fetch("pi"))
    assert_equal "Ada", Pali::ModelChoice.sole.chosen_by

    patch pali_admin_models_path, params: { use: "npc_fr", model: DEEPSEEK }
    assert_empty Pali::ModelChoice.all, "the default needs no choice"
  end

  test "only what's offered can be chosen" do
    log_in "Ada", password: "hunter2hunter2"
    patch pali_admin_models_path, params: { use: "npc_fr", model: "vendor/typo" }
    assert_response :unprocessable_content
    patch pali_admin_models_path, params: { use: "npc_xx", model: HAIKU }
    assert_response :not_found
    assert_empty Pali::ModelChoice.all
  end
end
