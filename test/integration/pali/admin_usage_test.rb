require "test_helper"

class Pali::AdminUsageTest < ActionDispatch::IntegrationTest
  setup do
    claimed("Ada").update!(admin: true)
    claimed("Pat")
    account = Pali::Player.for(username("Rae")).cloud_account("npc")
    Pali::CloudUsage.add(account, model: "vendor/m", usage: { "cost" => 0.0021, "prompt_tokens" => 1200 })
    Pali::CloudUsage.add(account, model: "vendor/old", usage: { "cost" => 0.5 }, now: Time.utc(2026, 1, 15))
  end

  test "hidden from everyone but admins" do
    log_in "Pat", password: "hunter2hunter2"
    get pali_admin_usage_path
    assert_response :not_found
  end

  test "admins see a month's usage by user, service and model, and earlier months" do
    log_in "Ada", password: "hunter2hunter2"
    get pali_admin_usage_path
    assert_response :success
    assert_select "strong", text: "$0.0021"
    assert_select "th[scope=row]", text: "rae"
    assert_select "th[scope=row]", text: "NPC replies"
    assert_select "th[scope=row]", text: "vendor/m"
    assert_select "td", text: "1,200"

    get pali_admin_usage_path(month: "2026-01")
    assert_select "h1", text: "Pali cloud usage: January 2026"
    assert_select "th[scope=row]", text: "vendor/old"
    assert_select "a[aria-current=page]", text: "January 2026"
  end
end
