# OpenRouter over HTTPS (Net::HTTP, no gem), shared by the NPC LLM
# (Pali::Llm) and the cloud speech engines (Pali::Speech). Configured
# through config.x.openrouter (a hash with api_key, from the credentials) in
# development and production only, so tests never call OpenRouter; tests
# pass a fake transport instead.
#
# Every POST is counted (Pali::CloudUsage) under the client's +account+: the
# service it's for and the user who asked. That's here, where calls are
# made, so a new kind of call can't go uncounted (at worst it's "other").
#
# No attribution headers (HTTP-Referer, X-Title) are sent: OpenRouter learns
# nothing about the app beyond the key.
class Pali::OpenRouter
  BASE = "https://openrouter.ai/api/v1/".freeze
  RETRYABLE = [ 408, 429, 500, 502, 503, 504 ].freeze
  NETWORK_ERRORS = [ Net::OpenTimeout, Net::ReadTimeout, SocketError, Errno::ECONNRESET, Errno::ECONNREFUSED, OpenSSL::SSL::SSLError ].freeze

  Response = Data.define(:status, :content_type, :body, :ms) do
    def ok? = status == 200
    def json = JSON.parse(body)
    # What the call used (tokens or seconds, and cost), if the answer says.
    def usage
      data = (json if json?)
      data["usage"] if data.is_a?(Hash) && data["usage"].is_a?(Hash)
    rescue JSON::ParserError
      nil
    end

    def json? = content_type.to_s.start_with?("application/json")

    # The error message from an error response's JSON, else the start of the body.
    def error_message
      data = (JSON.parse(body) rescue nil)
      (data.is_a?(Hash) && (data.dig("error", "message") || data["error"]).presence) || body.to_s[0, 200]
    end
  end

  class Error < StandardError
    def initialize(message, retryable:, spent: false)
      super(message)
      @retryable = retryable
      @spent = spent
    end

    def retryable? = @retryable

    # Whether OpenRouter refused because our credits or spending limit are used up.
    def spent? = @spent

    def timed_out? = false

    # Whether no host met what the request asked of one (a price, say).
    def no_host? = message.include?("No endpoints found")

    def self.from(response)
      with_status(response.status, response.error_message)
    end

    # 402 is credits (or, for a moment, too many calls at once); a used-up
    # key or budget limit is a 403 that says so.
    def self.with_status(status, message, retryable: RETRYABLE.include?(status))
      spent = status == 402 || (status == 403 && message.to_s.match?(/limit exceeded/i))
      new("#{status}: #{message}", retryable:, spent:)
    end
  end

  # No answer within the time allowed for the whole request.
  class TimedOut < Error
    def initialize(seconds) = super("no answer within #{seconds} s", retryable: false)

    def timed_out? = true
  end

  # The transport's signal that the deadline passed (turned into TimedOut).
  class Deadline < StandardError; end

  # Sends requests with Net::HTTP. A test's fake answers #call the same way.
  #
  # +timeout+ bounds the whole request. Net::HTTP's read_timeout alone
  # bounds only each wait for data, and OpenRouter keeps a slow request
  # alive with comments, so a slow model could take minutes.
  class NetHttp
    def call(method, url, headers:, body:, timeout:)
      Timeout.timeout(timeout, Deadline) { call!(method, url, headers:, body:, timeout:) }
    end

    def stream(url, headers:, body:, timeout:, &)
      Timeout.timeout(timeout, Deadline) { stream!(url, headers:, body:, timeout:, &) }
    end

    private

    def call!(method, url, headers:, body:, timeout:)
      uri = URI(url)
      http = Net::HTTP.new(uri.host, uri.port)
      http.use_ssl = uri.scheme == "https"
      http.open_timeout = 10
      http.read_timeout = timeout
      request = (method == :get ? Net::HTTP::Get : Net::HTTP::Post).new(uri)
      headers.each { |k, v| request[k] = v }
      request.body = body if body
      response = http.request(request)
      [ response.code.to_i, response["Content-Type"].to_s, response.body.to_s ]
    end

    # Like #call, but a 200's body is yielded in chunks as it arrives (and not returned).
    def stream!(url, headers:, body:, timeout:)
      uri = URI(url)
      http = Net::HTTP.new(uri.host, uri.port)
      http.use_ssl = uri.scheme == "https"
      http.open_timeout = 10
      http.read_timeout = timeout
      request = Net::HTTP::Post.new(uri)
      headers.each { |k, v| request[k] = v }
      request.body = body
      http.request(request) do |response|
        status = response.code.to_i
        if status == 200
          response.read_body { yield it }
          return [ status, response["Content-Type"].to_s, "" ]
        end
        return [ status, response["Content-Type"].to_s, response.read_body.to_s ]
      end
    end
  end

  # How requests are sent: Net::HTTP, or a test's fake (test/support/fake_open_router.rb).
  singleton_class.attr_accessor :transport
  self.transport = NetHttp.new

  def self.api_key = Rails.configuration.x.openrouter.to_h[:api_key].presence

  # A client from the configured key, or nil when OpenRouter isn't configured.
  def self.configured(timeout: 60, account: nil)
    new(api_key:, timeout:, account:) if api_key
  end

  def initialize(api_key:, timeout: 60, account: nil, transport: self.class.transport)
    @api_key = api_key
    @timeout = timeout
    @account = account || Pali::CloudUsage::Account.new(service: "other")
    @transport = transport
  end

  def post(path, body)
    counted(body) do |used|
      request(:post, path, body.to_json).tap { used.(it.usage) }
    end
  end

  # A POST whose 200 body streams (server-sent events): each chunk is
  # yielded as it arrives. Returns the Response (an error's body, or "").
  def stream(path, body, &)
    counted(body) do |used|
      events = Pali::Sse.new
      stream!(path, body) do |chunk|
        events.feed(chunk).each { |data| used.(usage_in(data)) if data.include?('"usage"') } # in the last event
        yield chunk
      end
    end
  end

  def get(path) = request(:get, path, nil)

  private

  # Counts the call the block makes, however it ends (cut short, refused).
  # The block is given a way to say what it used, and returns the Response.
  def counted(body)
    usage = nil
    response = yield ->(found) { usage = found || usage }
  ensure
    Pali::CloudUsage.add(@account, model: body[:model], usage:, failed: !response&.ok?)
  end

  def usage_in(data)
    JSON.parse(data)["usage"]
  rescue JSON::ParserError
    nil
  end

  def stream!(path, body, &)
    started = Process.clock_gettime(Process::CLOCK_MONOTONIC)
    headers = { "Authorization" => "Bearer #{@api_key}", "Content-Type" => "application/json" }
    status, content_type, response_body = @transport.stream(BASE + path, headers:, body: body.to_json, timeout: @timeout, &)
    Response.new(status:, content_type:, body: response_body, ms: ((Process.clock_gettime(Process::CLOCK_MONOTONIC) - started) * 1000).round)
  rescue Deadline
    raise TimedOut.new(@timeout)
  rescue *NETWORK_ERRORS => e
    raise Error.new("#{e.class}: #{e.message}", retryable: true)
  end

  def request(method, path, body)
    started = Process.clock_gettime(Process::CLOCK_MONOTONIC)
    headers = @api_key ? { "Authorization" => "Bearer #{@api_key}" } : {} # the model lists are public
    headers["Content-Type"] = "application/json" if body
    status, content_type, response_body = @transport.call(method, BASE + path, headers:, body:, timeout: @timeout)
    Response.new(status:, content_type:, body: response_body, ms: ((Process.clock_gettime(Process::CLOCK_MONOTONIC) - started) * 1000).round)
  rescue Deadline
    raise TimedOut.new(@timeout)
  rescue *NETWORK_ERRORS => e
    raise Error.new("#{e.class}: #{e.message}", retryable: true)
  end
end
