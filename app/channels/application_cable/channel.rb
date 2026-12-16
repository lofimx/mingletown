module ApplicationCable
  class Channel < ActionCable::Channel::Base
    private

    # A value from the browser session as it was when the socket connected
    # (nil under the channel test harness, whose stub connection has no session).
    def session_value(key) = connection.respond_to?(:session_value) ? connection.session_value(key) : nil
  end
end
