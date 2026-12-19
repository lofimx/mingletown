require "test_helper"

class Framework::SignTextTest < ActiveSupport::TestCase
  test "keeps lines, trims the edges and drops control characters" do
    assert_equal "Welcome!\n\nDungeon: down the stairs", Framework::SignText.clean("  Welcome!\r\n\r\nDungeon: down the stairs  \n\n")
    assert_equal "tab and bell gone", Framework::SignText.clean("tab\t and bell\a gone").squeeze(" ")
    assert_equal "", Framework::SignText.clean(nil)
    assert_equal "", Framework::SignText.clean(42)
  end

  test "at most 500 characters and 12 lines: longer is refused, not cut" do
    assert_equal "a" * 500, Framework::SignText.clean("a" * 500)
    assert_nil Framework::SignText.clean("a" * 501)
    assert_equal 12, Framework::SignText.clean((1..12).to_a.join("\n")).lines.size
    assert_nil Framework::SignText.clean((1..13).to_a.join("\n"))
  end
end
