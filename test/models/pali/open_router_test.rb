require "test_helper"

class Pali::OpenRouterTest < ActiveSupport::TestCase
  include FakeOpenRouter::Helpers

  test "requests carry the key and JSON, and nothing about the app" do
    with_open_router(FakeOpenRouter.new.on("chat/completions", body: { ok: true })) do |fake|
      response = Pali::OpenRouter.configured.post("chat/completions", { model: "m" })
      assert response.ok?
      assert response.json?
      request = fake.requests.sole
      assert_equal "https://openrouter.ai/api/v1/chat/completions", request.url
      assert_equal({ "Authorization" => "Bearer test-key", "Content-Type" => "application/json" }, request.headers)
      assert_equal({ "model" => "m" }, request.json)
    end
  end

  test "without a key, no Authorization header is sent (the model lists are public)" do
    fake = FakeOpenRouter.new.on("audio/speech/models", body: { data: [] })
    Pali::OpenRouter.new(api_key: nil, transport: fake).get("audio/speech/models")
    assert_equal({}, fake.requests.sole.headers)
  end

  test "errors carry the provider's message and say whether to retry" do
    response = Pali::OpenRouter::Response.new(status: 429, content_type: "application/json", body: { error: { message: "slow down" } }.to_json, ms: 1)
    error = Pali::OpenRouter::Error.from(response)
    assert_equal "429: slow down", error.message
    assert error.retryable?
    assert_not Pali::OpenRouter::Error.from(response.with(status: 400)).retryable?
    assert_not error.spent?
    assert Pali::OpenRouter::Error.from(response.with(status: 402)).spent?
    assert Pali::OpenRouter::Error.with_status(403, "Key limit exceeded (monthly limit).").spent?
    assert_not Pali::OpenRouter::Error.with_status(403, "Blocked by a content filter").spent?
    assert_equal "502: <html>", Pali::OpenRouter::Error.from(response.with(status: 502, body: "<html>")).message
  end

  test "network failures are retryable errors" do
    failing = Object.new
    def failing.call(*, **) = raise(Net::ReadTimeout)
    error = assert_raises(Pali::OpenRouter::Error) { Pali::OpenRouter.new(api_key: "k", transport: failing).get("x") }
    assert error.retryable?
  end

  test "a request past its deadline is a TimedOut error, not retried" do
    slow = Object.new
    def slow.call(*, **) = raise(Pali::OpenRouter::Deadline)
    def slow.stream(*, **) = raise(Pali::OpenRouter::Deadline)
    client = Pali::OpenRouter.new(api_key: "k", timeout: 10, transport: slow)
    [ -> { client.get("x") }, -> { client.stream("x", {}) { nil } } ].each do |call|
      error = assert_raises(Pali::OpenRouter::TimedOut, &call)
      assert_equal "no answer within 10 s", error.message
      assert error.timed_out?
      assert_not error.retryable?
    end
    assert_not Pali::OpenRouter::Error.new("x", retryable: true).timed_out?
  end

  test "the deadline bounds the whole request, though the server keeps sending (as OpenRouter does while a model is slow)" do
    server = TCPServer.new("127.0.0.1", 0)
    talker = Thread.new do
      socket = server.accept
      socket.readpartial(4096)
      socket.write("HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: 1000\r\n\r\n")
      20.times { socket.write(" ") && sleep(0.1) }
    rescue IOError, SystemCallError
      nil
    ensure
      socket&.close
    end
    started = Process.clock_gettime(Process::CLOCK_MONOTONIC)
    assert_raises(Pali::OpenRouter::Deadline) do
      Pali::OpenRouter::NetHttp.new.call(:get, "http://127.0.0.1:#{server.addr[1]}/", headers: {}, body: nil, timeout: 0.5)
    end
    assert_operator Process.clock_gettime(Process::CLOCK_MONOTONIC) - started, :<, 1.5
  ensure
    talker&.kill
    server&.close
  end
end
