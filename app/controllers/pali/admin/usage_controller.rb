module Pali
  module Admin
    # What this server's cloud calls used in a month (?month=2026-12, else
    # this one), by user, service and model.
    class UsageController < BaseController
      def show
        @months = CloudUsage.months
        @month = @months.find { it.strftime("%Y-%m") == params[:month] } || CloudUsage.month
        @report = CloudUsage::Report.new(CloudUsage.in_month(@month))
      end
    end
  end
end
