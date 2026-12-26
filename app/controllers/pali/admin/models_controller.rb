module Pali
  module Admin
    # Which cloud model does what (Pali::ModelUse), and switching one:
    # it's used from the next call on, by every process.
    class ModelsController < BaseController
      def show = list

      def update
        use = ModelUse.find(params.require(:use)) or return head(:not_found)
        model = params.require(:model)
        return head(:unprocessable_content) unless use.offers?(model)

        ModelChoice.choose(use, model, by: current_username)
        redirect_to pali_admin_models_path, notice: "#{use.name}: #{use.name_of(model)} from now on."
      end

      private

      def list
        @uses = ModelUse.all
        @chosen = ModelChoice.chosen
      end
    end
  end
end
