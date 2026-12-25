require "test_helper"

class Pali::CloudUsageTest < ActiveSupport::TestCase
  include FakeOpenRouter::Helpers

  RAE = Pali::CloudUsage::Account.new(service: "npc", username_key: "rae")
  USAGE = { "prompt_tokens" => 1200, "completion_tokens" => 300, "cost" => 0.005, "prompt_tokens_details" => { "cached_tokens" => 1000 } }.freeze
  COUNTS = %w[ calls failures unpriced prompt_tokens cached_tokens completion_tokens cost ].freeze

  def counted = Pali::CloudUsage.sole.attributes.values_at(*COUNTS)

  test "calls add up in one row a month for each user, service and model" do
    december = Time.utc(2026, 12, 31, 23, 59)
    2.times { Pali::CloudUsage.add(RAE, model: "m", usage: USAGE, now: december) }
    assert_equal [ 2, 0, 0, 2400, 2000, 600, 0.01.to_d ], counted

    Pali::CloudUsage.add(RAE, model: "m", usage: USAGE, now: december + 1.minute)
    Pali::CloudUsage.add(RAE.with(service: "judge"), model: "m", usage: USAGE, now: december)
    Pali::CloudUsage.add(RAE.with(username_key: "sam"), model: "m", usage: USAGE, now: december)
    Pali::CloudUsage.add(RAE, model: "n", usage: USAGE, now: december)
    assert_equal 5, Pali::CloudUsage.count
    assert_equal [ Date.new(2027, 1, 1), Date.new(2026, 12, 1) ], Pali::CloudUsage.months & [ Date.new(2027, 1, 1), Date.new(2026, 12, 1) ]
  end

  test "every POST is counted: answered, streamed, without a cost, refused or cut off; a GET isn't" do
    reply = { choices: [ { message: { content: "x" } } ], usage: USAGE }
    { FakeOpenRouter.new.on("chat", body: reply) => [ 1, 0, 0, 1200, 1000, 300, 0.005.to_d ],
      FakeOpenRouter.new.on("chat", body: { choices: [], usage: USAGE }) => [ 1, 0, 0, 1200, 1000, 300, 0.005.to_d ], # no content, but charged
      FakeOpenRouter.new.on("chat", status: 429, body: { error: { message: "slow down" } }) => [ 1, 1, 0, 0, 0, 0, 0 ],
      FakeOpenRouter.new.on("chat") { raise Pali::OpenRouter::Deadline } => [ 1, 1, 0, 0, 0, 0, 0 ] }.each do |fake, counts|
      Pali::CloudUsage.delete_all
      with_open_router(fake) do
        Pali::Llm.configured(account: RAE).complete(model: "m", messages: [])
      rescue Pali::Llm::Error
        nil
      end
      assert_equal counts, counted
      assert_equal %w[ rae npc m ], Pali::CloudUsage.sole.attributes.values_at("username_key", "service", "model")
    end

    Pali::CloudUsage.delete_all
    with_open_router(FakeOpenRouter.new.on("chat", body: FakeOpenRouter.sse("Namo", cost: 0.001))) { Pali::Llm.configured(account: RAE).stream(model: "m", messages: []) { } }
    assert_equal [ 1, 0, 0, 900, 0, 120, 0.001.to_d ], counted

    Pali::CloudUsage.delete_all
    with_open_router(FakeOpenRouter.new.on("audio/speech", body: "mp3", content_type: "audio/mpeg").on("models", body: {})) do
      client = Pali::OpenRouter.configured
      client.get("models")
      client.post("audio/speech", { model: "voice" })
    end
    assert_equal [ 1, 0, 1, 0, 0, 0, 0 ], counted
    assert_equal "other", Pali::CloudUsage.sole.service
  end

  test "accounts that can't be written don't fail the call" do
    Pali::CloudUsage.add(RAE.with(service: nil), model: "m") # "" service is kept
    broken = ->(*, **) { raise ActiveRecord::StatementInvalid, "down" }
    original = Pali::CloudUsage.method(:upsert_all)
    Pali::CloudUsage.define_singleton_method(:upsert_all, &broken)
    assert_nothing_raised { Pali::CloudUsage.add(RAE, model: "m") }
  ensure
    Pali::CloudUsage.define_singleton_method(:upsert_all, original) if original
  end

  test "a month's report: the costliest first, by user, service and model" do
    { [ "rae", "npc", "m" ] => 3, [ "rae", "judge", "n" ] => 1, [ "", "eval", "m" ] => 6 }.each do |(username_key, service, model), cost|
      Pali::CloudUsage.add(Pali::CloudUsage::Account.new(service:, username_key:), model:, usage: { "cost" => cost })
    end
    report = Pali::CloudUsage::Report.new(Pali::CloudUsage.in_month(Pali::CloudUsage.month))
    named = ->(lines) { lines.map { [ it.name, it.cost.to_i, it.share(report.total) ] } }
    assert_equal [ [ "(no one: scripts)", 6, 60 ], [ "rae", 4, 40 ] ], named.(report.by_user)
    assert_equal [ [ "Eval script", 6, 60 ], [ "NPC replies", 3, 30 ], [ "Quest judge", 1, 10 ] ], named.(report.by_service)
    assert_equal [ [ "m", 9, 90 ], [ "n", 1, 10 ] ], named.(report.by_model)
    assert_equal [ 10, 3 ], [ report.total.cost.to_i, report.total.calls ]
    assert_equal 0, Pali::CloudUsage::Report.new([]).then { it.total.share(it.total) }
  end
end
