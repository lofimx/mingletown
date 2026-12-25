require "test_helper"

class Pali::SseTest < ActiveSupport::TestCase
  test "gives each event's data once its line is complete, however the bytes are split" do
    sse = Pali::Sse.new
    assert_equal [], sse.feed("data: {\"a\"")
    assert_equal [ "{\"a\":1}" ], sse.feed(":1}\n\ndata: {\"b\"")
    assert_equal [ "{\"b\":2}" ], sse.feed(":2}\n")
    assert_equal [], sse.feed("\n")
    assert_not sse.done?
  end

  test "skips comments and blank lines, and stops at [DONE]" do
    sse = Pali::Sse.new
    assert_equal [ "x" ], sse.feed(": OPENROUTER PROCESSING\n\ndata: x\r\n\r\ndata: [DONE]\n\ndata: after\n")
    assert sse.done?
  end
end
