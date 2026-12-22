module Api
  # GET /api/name_claim?name=Mo: whether a name is claimed (has a password),
  # so the login form shows its password box only when it's needed
  # (mingletown/NameLogin.ts). Anyone may ask: a claimed name says so at login
  # anyway. Limited per address.
  class NameClaimsController < ApplicationController
    rate_limit to: RateLimits::NAME_LOOKUPS_PER_IP, within: RateLimits::LOOKUP_WINDOW,
               store: RateLimits, with: -> { head :too_many_requests }

    def show
      username = Username.new(params[:name])
      render json: { claimed: username.valid? && User.exists?(username_key: username.key) }
    end
  end
end
