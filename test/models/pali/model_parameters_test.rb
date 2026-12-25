require "test_helper"

class Pali::ModelParametersTest < ActiveSupport::TestCase
  include FakeOpenRouter::Helpers

  OPTIONS = { max_tokens: 4000, reasoning: { effort: "low" }, temperature: 0.7 }.freeze
  MODELS = { data: [ { id: "vendor/a", supported_parameters: %w[ max_tokens reasoning response_format ] } ] }.freeze

  def client = Pali::OpenRouter.configured

  test "sends only what the model's providers accept" do
    with_open_router(FakeOpenRouter.new.on("models", body: MODELS)) do
      assert_equal({ max_tokens: 4000, reasoning: { effort: "low" } }, Pali::ModelParameters.filter("vendor/a", OPTIONS, client:))
    end
  end

  test "an unlisted model, or no list, gets only the safe options" do
    with_open_router(FakeOpenRouter.new.on("models", body: MODELS)) do
      assert_equal({ max_tokens: 4000 }, Pali::ModelParameters.filter("vendor/b", OPTIONS, client:))
    end
    with_open_router(FakeOpenRouter.new.on("models", status: 503, body: { error: { message: "down" } })) do
      assert_equal({ max_tokens: 4000 }, Pali::ModelParameters.filter("vendor/a", OPTIONS, client:))
    end
  end

  test "without OpenRouter, options are left alone" do
    assert_equal OPTIONS, Pali::ModelParameters.filter("vendor/a", OPTIONS, client: nil)
  end
end
