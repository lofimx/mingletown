require "test_helper"

class WwwRedirectTest < ActionDispatch::IntegrationTest
  test "www.mingle.town redirects to mingle.town, keeping the path and query" do
    host! "www.mingle.town"
    get "/kenneymini/spaces/town?x=1"
    assert_redirected_to "https://mingle.town/kenneymini/spaces/town?x=1"
    post "/session"
    assert_redirected_to "https://mingle.town/session"
  end

  test "other hosts are untouched" do
    get root_path
    assert_response :success
  end
end
