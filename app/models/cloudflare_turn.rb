# Short-lived Cloudflare TURN credentials for WebRTC, as ICE servers.
#
# Configured per environment through config.x.cloudflare_turn (a hash with
# turn_key_id and turn_api_token, from the credentials). The test environment
# leaves it unset, so tests never call Cloudflare.
class CloudflareTurn
  CREDENTIAL_TTL = 86_400 # 24 hours

  # ICE servers from Cloudflare, or nil when TURN isn't configured or the call fails.
  def self.ice_servers
    config = Rails.configuration.x.cloudflare_turn.to_h
    key_id, api_token = config.values_at(:turn_key_id, :turn_api_token)
    return nil unless key_id.present? && api_token.present?

    new(key_id:, api_token:).ice_servers
  end

  # Collapses Cloudflare's response into one STUN and one TURN entry (browsers
  # warn above 5 entries) and drops port 53 URLs, which browsers block.
  def self.normalize(ice_servers)
    stun_urls = []
    turn_urls = []
    username = credential = nil

    Array(ice_servers).each do |server|
      Array(server["urls"]).each do |url|
        next if url.include?(":53")

        if url.start_with?("stun:")
          stun_urls << url
        else
          turn_urls << url
          username ||= server["username"]
          credential ||= server["credential"]
        end
      end
    end

    servers = []
    servers << { urls: stun_urls } if stun_urls.any?
    servers << { urls: turn_urls, username: username, credential: credential } if turn_urls.any?
    servers.presence
  end

  def initialize(key_id:, api_token:)
    @key_id = key_id
    @api_token = api_token
  end

  def ice_servers
    uri = URI("https://rtc.live.cloudflare.com/v1/turn/keys/#{@key_id}/credentials/generate-ice-servers")
    http = Net::HTTP.new(uri.host, uri.port)
    http.use_ssl = true
    http.open_timeout = 5
    http.read_timeout = 5

    request = Net::HTTP::Post.new(uri)
    request["Authorization"] = "Bearer #{@api_token}"
    request["Content-Type"] = "application/json"
    request.body = { ttl: CREDENTIAL_TTL }.to_json

    response = http.request(request)
    unless response.is_a?(Net::HTTPSuccess)
      Rails.logger.error "[ICE] Cloudflare TURN API error: #{response.code}"
      return nil
    end

    self.class.normalize(JSON.parse(response.body)["iceServers"])
  rescue StandardError => e
    Rails.logger.error "[ICE] Cloudflare TURN API request failed: #{e.message}"
    nil
  end
end
