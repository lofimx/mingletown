# OpenRouter over HTTPS (Net::HTTP, no gem), shared by the NPC LLM
# (Pali::Llm) and the cloud speech engines (Pali::Speech). Configured
# through config.x.openrouter (a hash with api_key, from the credentials) in
# development and production only, so tests never call OpenRouter; tests
# pass a fake transport instead.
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
    def json? = content_type.to_s.start_with?("application/json")

    # The error message from an error response's JSON, else the start of the body.
    def error_message
      data = (JSON.parse(body) rescue nil)
      (data.is_a?(Hash) && (data.dig("error", "message") || data["error"]).presence) || body.to_s[0, 200]
    end
  end

  class Error < StandardError
    def initialize(message, retryable:)
      super(message)
      @retryable = retryable
    end

    def retryable? = @retryable

    def timed_out? = false

    def self.from(response)
      new("#{response.status}: #{response.error_message}", retryable: RETRYABLE.include?(response.status))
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
  def self.configured(timeout: 60)
    new(api_key:, timeout:) if api_key
  end

  def initialize(api_key:, timeout: 60, transport: self.class.transport)
    @api_key = api_key
    @timeout = timeout
    @transport = transport
  end

  def post(path, body) = request(:post, path, body.to_json)

  # A POST whose 200 body streams (server-sent events): each chunk is
  # yielded as it arrives. Returns the Response (an error's body, or "").
  def stream(path, body, &)
    started = Process.clock_gettime(Process::CLOCK_MONOTONIC)
    headers = { "Authorization" => "Bearer #{@api_key}", "Content-Type" => "application/json" }
    status, content_type, response_body = @transport.stream(BASE + path, headers:, body: body.to_json, timeout: @timeout, &)
    Response.new(status:, content_type:, body: response_body, ms: ((Process.clock_gettime(Process::CLOCK_MONOTONIC) - started) * 1000).round)
  rescue Deadline
    raise TimedOut.new(@timeout)
  rescue *NETWORK_ERRORS => e
    raise Error.new("#{e.class}: #{e.message}", retryable: true)
  end

  def get(path) = request(:get, path, nil)

  private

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
