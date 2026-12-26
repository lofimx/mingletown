require "test_helper"

class Pali::LlmTest < ActiveSupport::TestCase
  MESSAGES = [ { role: "system", content: "rules" }, { role: "user", content: "namo" } ].freeze

  test "tests never call OpenRouter: it isn't configured in the test environment" do
    assert_nil Rails.configuration.x.openrouter
    assert_nil Pali::Llm.configured
  end

  test "the request asks for strict JSON from providers that support it, and for the cost" do
    body = Pali::Llm.request_body(model: "vendor/model", messages: MESSAGES, schema: Pali::Reply::SCHEMA, temperature: 0.7, max_tokens: 900)

    assert_equal "vendor/model", body[:model]
    assert_equal MESSAGES, body[:messages]
    assert_equal({ type: "json_schema", json_schema: { name: "npc_reply", strict: true, schema: Pali::Reply::SCHEMA } }, body[:response_format])
    assert_equal({ require_parameters: true, zdr: true, data_collection: "deny" }, body[:provider])
    assert_equal({ include: true }, body[:usage])
    assert_equal [ 0.7, 900 ], body.values_at(:temperature, :max_tokens)
  end

  test "a schema can be named (the judge's verdict)" do
    body = Pali::Llm.request_body(model: "m", messages: MESSAGES, schema: Pali::Judge::SCHEMA, schema_name: "verdict")
    assert_equal "verdict", body.dig(:response_format, :json_schema, :name)
  end

  test "without a schema, no response format is asked for; options left nil are left out" do
    body = Pali::Llm.request_body(model: "m", messages: MESSAGES, temperature: nil)
    assert_not body.key?(:response_format)
    assert_not body[:provider].key?(:require_parameters)
    assert_not body.key?(:temperature)
  end

  test "a response gives the content, the model that answered, tokens and cost" do
    json = { id: "gen-1", model: "vendor/model-2025", choices: [ { message: { content: "{\"say\":[]}" } } ],
             usage: { prompt_tokens: 1200, completion_tokens: 300, cost: 0.0051, prompt_tokens_details: { cached_tokens: 1000 } } }.to_json
    completion = Pali::Llm.parse_response(200, json, ms: 812)

    assert_equal "{\"say\":[]}", completion.content
    assert_equal "vendor/model-2025", completion.model
    assert_equal [ 1200, 300, 1000 ], [ completion.prompt_tokens, completion.completion_tokens, completion.cached_tokens ]
    assert_in_delta 0.0051, completion.cost
    assert_equal 812, completion.ms
  end

  test "an error response raises, saying whether it's worth retrying" do
    error = assert_raises(Pali::Llm::Error) { Pali::Llm.parse_response(429, { error: { message: "slow down" } }.to_json, ms: 5) }
    assert_equal "429: slow down", error.message
    assert error.retryable?

    error = assert_raises(Pali::Llm::Error) { Pali::Llm.parse_response(400, { error: { message: "bad schema" } }.to_json, ms: 5) }
    assert_not error.retryable?

    assert_predicate assert_raises(Pali::Llm::Error) { Pali::Llm.parse_response(502, "<html>", ms: 5) }, :retryable?
  end

  test "a 200 without content (the provider gave up) raises a retryable error" do
    json = { choices: [ { message: { content: nil }, finish_reason: "error" } ] }.to_json
    assert_predicate assert_raises(Pali::Llm::Error) { Pali::Llm.parse_response(200, json, ms: 5) }, :retryable?
  end
end

class Pali::LlmStreamTest < ActiveSupport::TestCase
  include FakeOpenRouter::Helpers

  MESSAGES = [ { role: "user", content: "namo" } ].freeze

  test "streams the content piece by piece, then gives the whole completion with its usage" do
    with_open_router(FakeOpenRouter.new.on("chat/completions", body: FakeOpenRouter.sse("{\"say\": []}", model: "vendor/served"), content_type: "text/event-stream")) do |fake|
      pieces = []
      completion = Pali::Llm.configured.stream(model: "vendor/m", messages: MESSAGES) { pieces << it }

      assert_operator pieces.size, :>, 1
      assert_equal "{\"say\": []}", pieces.join
      assert_equal "{\"say\": []}", completion.content
      assert_equal [ "vendor/served", 900, 120, 0.001 ], [ completion.model, completion.prompt_tokens, completion.completion_tokens, completion.cost ]
      assert_equal true, fake.sent("chat/completions").last.json["stream"]
      assert_equal "Bearer test-key", fake.sent("chat/completions").last.headers["Authorization"]
    end
  end

  test "an error status raises, retryable when it's worth retrying" do
    with_open_router(FakeOpenRouter.new.on("chat/completions", status: 429, body: { error: { message: "slow down" } })) do
      error = assert_raises(Pali::Llm::Error) { Pali::Llm.configured.stream(model: "m", messages: MESSAGES) { } }
      assert_match "slow down", error.message
      assert error.retryable?
    end
  end

  test "an error in the middle of the stream raises" do
    body = "data: #{{ choices: [ { delta: { content: "{" } } ] }.to_json}\n\ndata: #{{ error: { message: "provider fell over" } }.to_json}\n\n"
    with_open_router(FakeOpenRouter.new.on("chat/completions", body:, content_type: "text/event-stream")) do
      error = assert_raises(Pali::Llm::Error) { Pali::Llm.configured.stream(model: "m", messages: MESSAGES) { } }
      assert_match "provider fell over", error.message
    end
  end

  test "a preference for some hosts is a wish: with none that meets it, any private host is asked" do
    routing = { sort: "throughput", max_price: { prompt: 0.1 }, zdr: false }
    with_open_router(FakeOpenRouter.new.on("chat/completions", status: 404, body: { error: { message: "No endpoints found that satisfy the max price for this request" } })) do |fake|
      [ -> { Pali::Llm.configured.stream(model: "m", messages: MESSAGES, routing:) { } }, -> { Pali::Llm.configured.complete(model: "m", messages: MESSAGES, routing:) } ].each do |call|
        assert_raises(Pali::Llm::Error, &call)
        wished, any = fake.sent("chat/completions").last(2).map { it.json["provider"] }
        assert_equal({ "sort" => "throughput", "max_price" => { "prompt" => 0.1 }, "zdr" => true, "data_collection" => "deny" }, wished, "never looser than private")
        assert_equal({ "zdr" => true, "data_collection" => "deny" }, any)
      end
      assert_equal 4, fake.sent("chat/completions").size
    end
  end

  test "any other error isn't asked again" do
    with_open_router(FakeOpenRouter.new.on("chat/completions", status: 429, body: { error: { message: "slow down" } })) do |fake|
      assert_raises(Pali::Llm::Error) { Pali::Llm.configured.complete(model: "m", messages: MESSAGES, routing: { sort: "price" }) }
      assert_equal 1, fake.sent("chat/completions").size
    end
  end

  test "players' words go only to hosts that keep nothing and train on nothing; the lab's go anywhere" do
    assert_equal({ zdr: true, data_collection: "deny" }, Pali::Llm.request_body(model: "m", messages: MESSAGES)[:provider])
    assert_equal({ require_parameters: true, zdr: true, data_collection: "deny" }, Pali::Llm.request_body(model: "m", messages: MESSAGES, schema: {})[:provider])
    assert_not Pali::Llm.request_body(model: "m", messages: MESSAGES, private: false).key?(:provider)
  end
end
