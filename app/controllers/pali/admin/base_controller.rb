module Pali
  module Admin
    # The Pali world's admin pages: site admins only, hidden (404) from everyone else.
    class BaseController < ApplicationController
      before_action :require_login
      before_action :require_admin

      private

      # A cloud call failed: say why, as JSON.
      def cloud_error(error) = render(json: { error: error.message }, status: :bad_gateway)

      def openrouter
        account = Pali::CloudUsage::Account.new(service: "lab", username_key: current_username.key)
        Pali::OpenRouter.configured(timeout: Pali::Speech::Config.current.lab_timeout, account:) or raise Pali::OpenRouter::Error.new("OpenRouter isn't configured", retryable: false)
      end

      def language = Pali::Language.fetch(params.require(:language))
    end
  end
end
