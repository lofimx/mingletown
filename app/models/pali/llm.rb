# OpenRouter chat completions for the NPCs, the judge and the speech lab's
# audio-in models and clean-up (over Pali::OpenRouter).
#
# Players' words, drawings and voices go only to hosts that say they keep
# nothing and train on nothing (PRIVATE: OpenRouter's provider preferences).
# +routing+ (which of a model's hosts to prefer, at what price) is a wish: if
# no host meets it, the call is made again without. It can't loosen PRIVATE.
# The speech lab, where only admins speak, tries models anywhere (private: false).
class Pali::Llm
  PRIVATE = { zdr: true, data_collection: "deny" }.freeze
  Completion = Data.define(:content, :model, :prompt_tokens, :completion_tokens, :cached_tokens, :cost, :ms)
  Error = Pali::OpenRouter::Error

  # A client from the configured key, or nil when OpenRouter isn't configured.
  def self.configured(timeout: 60, account: nil)
    client = Pali::OpenRouter.configured(timeout:, account:)
    new(client:) if client
  end

  def self.request_body(model:, messages:, schema: nil, schema_name: "npc_reply", private: true, routing: nil, **options)
    body = { model:, messages:, usage: { include: true } }
    body[:provider] = { **routing.to_h, **(private ? PRIVATE : {}) }.presence
    if schema
      body[:response_format] = { type: "json_schema", json_schema: { name: schema_name, strict: true, schema: } }
      body[:provider] = { require_parameters: true, **body[:provider].to_h } # only providers that honour response_format
    end
    body.compact.merge(options.compact)
  end

  def self.parse_response(status, body, ms:)
    data = JSON.parse(body) rescue nil
    unless status == 200 && data.is_a?(Hash)
      message = data.is_a?(Hash) ? data.dig("error", "message") : body.to_s[0, 200]
      raise Error.with_status(status, message, retryable: Pali::OpenRouter::RETRYABLE.include?(status) || data.nil?)
    end

    content = data.dig("choices", 0, "message", "content")
    raise Error.new("200 without content (#{data.dig("choices", 0, "finish_reason")})", retryable: true) if content.blank?

    usage = data["usage"].to_h
    Completion.new(content:, model: data["model"], prompt_tokens: usage["prompt_tokens"], completion_tokens: usage["completion_tokens"],
                   cached_tokens: usage.dig("prompt_tokens_details", "cached_tokens"), cost: usage["cost"], ms:)
  end

  def initialize(client:, private: true)
    @client = client
    @private = private
  end

  def complete(model:, messages:, schema: nil, schema_name: "npc_reply", routing: nil, **options)
    preferring(routing) do |hosts|
      response = @client.post("chat/completions", self.class.request_body(model:, messages:, schema:, schema_name:, private: @private, routing: hosts, **options))
      self.class.parse_response(response.status, response.body, ms: response.ms)
    end
  end

  # Like #complete, but streamed: yields each piece of the content as it
  # arrives, then returns the whole Completion (usage comes in the last event).
  def stream(routing: nil, **request, &)
    preferring(routing) { |hosts| stream!(routing: hosts, **request, &) }
  end

  private

  # Runs the block with +routing+, then without if no host meets it (nothing has been streamed by then).
  def preferring(routing)
    yield routing
  rescue Error => e
    raise unless routing && e.no_host?

    Rails.logger.warn("Pali LLM: no host for #{routing}: asking any")
    yield nil
  end

  def stream!(model:, messages:, schema: nil, schema_name: "npc_reply", **options)
    sse = Pali::Sse.new
    content = +""
    usage = {}
    served_by = model
    response = @client.stream("chat/completions", self.class.request_body(model:, messages:, schema:, schema_name:, private: @private, stream: true, **options)) do |chunk|
      sse.feed(chunk).each do |data|
        event = JSON.parse(data) rescue next
        raise Error.new("stream: #{event.dig("error", "message")}", retryable: true) if event["error"]

        served_by = event["model"] || served_by
        usage = event["usage"] if event["usage"]
        piece = event.dig("choices", 0, "delta", "content")
        next if piece.blank?

        content << piece
        yield piece
      end
    end
    self.class.parse_response(response.status, response.body, ms: response.ms) unless response.ok? # raises
    raise Error.new("200 without content (stream)", retryable: true) if content.blank?

    Completion.new(content:, model: served_by, prompt_tokens: usage["prompt_tokens"], completion_tokens: usage["completion_tokens"],
                   cached_tokens: usage.dig("prompt_tokens_details", "cached_tokens"), cost: usage["cost"], ms: response.ms)
  end
end
