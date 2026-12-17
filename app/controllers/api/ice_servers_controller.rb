module Api
  # GET /api/ice_servers: STUN/TURN configuration for WebRTC.
  #
  # Cloudflare TURN when it's configured (see CloudflareTurn; credentials are
  # cached at half their TTL), otherwise Cloudflare's public STUN server.
  # Copied from Diablo Town.
  class IceServersController < ApplicationController
    CACHE_TTL = CloudflareTurn::CREDENTIAL_TTL / 2

    FALLBACK_ICE_SERVERS = [ { urls: "stun:stun.cloudflare.com:3478" } ].freeze

    def show
      return head :unauthorized unless current_username

      ice_servers = Rails.cache.fetch("cloudflare_ice_servers", expires_in: CACHE_TTL) { CloudflareTurn.ice_servers }
      render json: { ice_servers: ice_servers || FALLBACK_ICE_SERVERS }
    end
  end
end
