module Api
  # GET /api/ice_servers: STUN/TURN configuration for WebRTC.
  #
  # Uses Cloudflare TURN when cloudflare.turn_key_id / cloudflare.turn_api_token
  # are in the credentials (short-lived credentials, cached at half their TTL);
  # otherwise falls back to Cloudflare's public STUN server. Copied from Diablo Town.
  class IceServersController < ApplicationController
    CREDENTIAL_TTL = 86_400 # 24 hours
    CACHE_TTL = CREDENTIAL_TTL / 2

    FALLBACK_ICE_SERVERS = [ { urls: "stun:stun.cloudflare.com:3478" } ].freeze

    def show
      return head :unauthorized unless current_username

      ice_servers = Rails.cache.fetch("cloudflare_ice_servers", expires_in: CACHE_TTL) { fetch_cloudflare_credentials }
      render json: { ice_servers: ice_servers || FALLBACK_ICE_SERVERS }
    end

    private

    def fetch_cloudflare_credentials
      key_id = Rails.application.credentials.dig(:cloudflare, :turn_key_id)
      api_token = Rails.application.credentials.dig(:cloudflare, :turn_api_token)
      return nil unless key_id.present? && api_token.present?

      uri = URI("https://rtc.live.cloudflare.com/v1/turn/keys/#{key_id}/credentials/generate-ice-servers")
      http = Net::HTTP.new(uri.host, uri.port)
      http.use_ssl = true
      http.open_timeout = 5
      http.read_timeout = 5

      request = Net::HTTP::Post.new(uri)
      request["Authorization"] = "Bearer #{api_token}"
      request["Content-Type"] = "application/json"
      request.body = { ttl: CREDENTIAL_TTL }.to_json

      response = http.request(request)
      unless response.is_a?(Net::HTTPSuccess)
        Rails.logger.error "[ICE] Cloudflare TURN API error: #{response.code}"
        return nil
      end

      normalize_ice_servers(JSON.parse(response.body)["iceServers"])
    rescue StandardError => e
      Rails.logger.error "[ICE] Cloudflare TURN API request failed: #{e.message}"
      nil
    end

    # Collapse Cloudflare's response into one STUN and one TURN entry (browsers
    # warn above 5 entries) and drop port 53 URLs, which browsers block.
    def normalize_ice_servers(ice_servers)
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
  end
end
