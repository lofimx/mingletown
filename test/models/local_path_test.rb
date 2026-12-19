require "test_helper"

class LocalPathTest < ActiveSupport::TestCase
  test "a path on this site, under the given prefix" do
    assert LocalPath.under?("/kenneytiny/spaces/club/maps/cellar?from=a", "/kenneytiny/spaces/club/")
    assert LocalPath.under?("/kenneymini", "/")
    assert_not LocalPath.under?("/kenneytiny/spaces/clubhouse/maps/x", "/kenneytiny/spaces/club/")
    assert_not LocalPath.under?("/kenneytiny/spaces/club", "/kenneytiny/spaces/club/")
  end

  test "never another site, so it can't be used to send people elsewhere" do
    [ "", "//evil.example/", "/\\evil.example/", "https://evil.example/", "javascript:alert(1)",
      "evil.example", "/a\nLocation: https://evil.example", nil ].each do |path|
      assert_not LocalPath.under?(path, "/"), path.inspect
    end
  end
end
