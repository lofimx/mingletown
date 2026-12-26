# What cloud calls (Pali::OpenRouter) used: one row a month (UTC, as
# OpenRouter's own limit resets) for each user, service and model, added to
# after every call and kept for good. Totals only, never what was said.
# +username_key+ is "" when no one asked (the eval script). +failures+ are
# calls that gave no answer; +unpriced+ those that did, but without a cost
# (speech synthesis answers with bare audio). Each server counts its own.
class Pali::CloudUsage < ApplicationRecord
  self.table_name = "pl_cloud_usage"

  self::SERVICES = { "npc" => "NPC replies", "judge" => "Quest judge", "summary" => "NPC memories", "hearing" => "Push-to-talk",
                     "drawing" => "Drawings", "reading" => "Reading aloud",
                     "lab" => "Speech lab", "eval" => "Eval script", "other" => "Other" }.freeze
  self::COUNTS = %i[ calls failures unpriced prompt_tokens cached_tokens completion_tokens seconds cost ].freeze

  self::ADD = <<~SQL.squish.freeze
    calls = pl_cloud_usage.calls + excluded.calls,
    failures = pl_cloud_usage.failures + excluded.failures,
    unpriced = pl_cloud_usage.unpriced + excluded.unpriced,
    prompt_tokens = pl_cloud_usage.prompt_tokens + excluded.prompt_tokens,
    cached_tokens = pl_cloud_usage.cached_tokens + excluded.cached_tokens,
    completion_tokens = pl_cloud_usage.completion_tokens + excluded.completion_tokens,
    seconds = pl_cloud_usage.seconds + excluded.seconds,
    cost = pl_cloud_usage.cost + excluded.cost,
    updated_at = excluded.updated_at
  SQL

  # Whom calls are counted under, and what they're for.
  Account = Data.define(:service, :username_key) do
    def initialize(service:, username_key: "") = super(service: service.to_s, username_key: username_key.to_s)
  end

  scope :in_month, ->(month) { where(month:) }

  class << self
    def month(now = Time.current) = now.utc.to_date.beginning_of_month

    # The months with any usage, the latest first, this one always included.
    def months = (distinct.pluck(:month) | [ month ]).sort.reverse

    # Adds one call. An account that can't be written never fails the call.
    def add(account, model:, usage: nil, failed: false, now: Time.current)
      row = { month: month(now), username_key: account.username_key, service: account.service, model: model.to_s, **counts(usage, failed:) }
      upsert_all([ row ], unique_by: :index_pl_cloud_usage_on_what_it_counts, on_duplicate: Arel.sql(self::ADD))
    rescue ActiveRecord::ActiveRecordError => e
      Rails.logger.error("Pali cloud usage not counted (#{account.service}, #{model}): #{e.message}")
    end

    # What one call adds, from OpenRouter's usage object (nil if it gave none).
    def counts(usage, failed: false)
      usage = usage.to_h
      { calls: 1, failures: failed ? 1 : 0, unpriced: !failed && usage["cost"].nil? ? 1 : 0,
        prompt_tokens: usage["prompt_tokens"].to_i, cached_tokens: usage["prompt_tokens_details"].to_h["cached_tokens"].to_i,
        completion_tokens: usage["completion_tokens"].to_i, seconds: usage["seconds"].to_f, cost: usage["cost"].to_d }
    end
  end
end
