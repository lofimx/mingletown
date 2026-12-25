# A stand-in for OpenRouter (and a local ASR server): answers requests by
# URL, and records them so tests can check what was sent.
class FakeOpenRouter
  Request = Data.define(:method, :url, :headers, :body) do
    def json = JSON.parse(body)
  end

  # A block's answer with its own status: FakeOpenRouter::Reply.new(400, {...}).
  Reply = Data.define(:status, :body)

  attr_reader :requests

  def initialize
    @requests = []
    @routes = []
  end

  # Answers requests whose URL contains +fragment+ (the longest match wins:
  # "audio/speech/models" before "audio/speech"). With a block, the body is
  # the block's answer to each Request.
  def on(fragment, body: {}, status: 200, content_type: "application/json", &answer)
    @routes << [ fragment, lambda do |request|
      reply = answer ? answer.(request) : body
      reply.is_a?(Reply) ? [ reply.status, content_type, encode(reply.body) ] : [ status, content_type, encode(reply) ]
    end ]
    @routes.sort_by! { -it.first.length }
    self
  end

  def call(method, url, headers:, body:, timeout:)
    request = Request.new(method:, url:, headers:, body:)
    @requests << request
    route = @routes.find { |fragment, _| url.include?(fragment) } or raise "FakeOpenRouter: nothing for #{method} #{url}"
    route.last.(request)
  end

  # Streams the routed body in small chunks (OpenRouter's server-sent events).
  def stream(url, headers:, body:, timeout:)
    request = Request.new(method: :post, url:, headers:, body:)
    @requests << request
    route = @routes.find { |fragment, _| url.include?(fragment) } or raise "FakeOpenRouter: nothing for POST #{url}"
    status, content_type, response_body = route.last.(request)
    return [ status, content_type, response_body ] unless status == 200

    response_body.chars.each_slice(11) { yield it.join }
    [ status, content_type, "" ]
  end

  def sent(fragment) = requests.select { it.url.include?(fragment) }

  private def encode(body) = body.is_a?(String) ? body : body.to_json

  # A streamed chat completion of +content+, in small deltas, with usage last.
  def self.sse(content, model: "test/model", cost: 0.001)
    deltas = content.chars.each_slice(9).map(&:join)
    events = deltas.map { { model:, choices: [ { delta: { content: it } } ] } }
    events << { model:, choices: [ { delta: {}, finish_reason: "stop" } ], usage: { prompt_tokens: 900, completion_tokens: 120, cost: } }
    events.map { "data: #{it.to_json}\n\n" }.join + ": keep-alive\n\ndata: [DONE]\n\n"
  end

  module Helpers
    # Runs the block with OpenRouter configured (a fake key) and answered by +fake+.
    def with_open_router(fake = FakeOpenRouter.new, local_asr_url: nil)
      saved = [ Rails.configuration.x.openrouter, Pali::OpenRouter.transport ]
      Rails.configuration.x.openrouter = { api_key: "test-key" }
      Pali::OpenRouter.transport = fake
      Pali::Speech::Config.instance_variable_set(:@current, Pali::Speech::Config.current.with(local_asr_url:)) if local_asr_url
      yield fake
    ensure
      Rails.configuration.x.openrouter, Pali::OpenRouter.transport = saved
      Pali::Speech::Config.instance_variable_set(:@current, nil)
    end

    # A 16 kHz mono WAV of +seconds+ of quiet.
    def lab_wav(seconds = 0.5, rate: 16_000, channels: 1)
      frames = (seconds * rate).round
      data = ([ 0 ] * frames * channels).pack("s<*")
      [ "RIFF", 36 + data.bytesize, "WAVE", "fmt ", 16, 1, channels, rate, rate * 2 * channels, 2 * channels, 16, "data", data.bytesize ].pack("a4Va4a4VvvVVvva4V") + data
    end
  end
end
