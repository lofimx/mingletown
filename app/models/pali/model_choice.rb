module Pali
  # The model an admin chose for one use of cloud models (Pali::ModelUse),
  # over the configured one: kept in the database, so that every process
  # sees a change at its next call, with no restart.
  class ModelChoice < ApplicationRecord
    validates :use, uniqueness: true
    validate :offered

    # The models chosen, by use. One that's no longer offered no longer counts.
    def self.chosen = pluck(:use, :model).select { |use, model| ModelUse.find(use)&.offers?(model) }.to_h

    # Uses +model+ for +use+ from now on: the default again if it's the default's id.
    def self.choose(use, model, by:)
      return where(use: use.id).delete_all if model == use.default

      find_or_initialize_by(use: use.id).update!(model:, chosen_by: by.to_s)
    end

    private

    def offered
      errors.add(:model, "isn't offered for this") unless ModelUse.find(use)&.offers?(model)
    end
  end
end
