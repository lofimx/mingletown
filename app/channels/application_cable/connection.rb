module ApplicationCable
  # Identifies the socket by the browser session's name and presence token.
  # Rejects the connection if someone else holds the name.
  class Connection < ActionCable::Connection::Base
    identified_by :username, :presence_token, :browser_secret

    def connect
      session = request.session
      reject_unauthorized_connection if session[:username].blank? || session[:presence_token].blank?

      self.username = Username.new(session[:username])
      self.presence_token = session[:presence_token]
      self.browser_secret = session[:browser_secret]

      unless Presence.claim(username, token: presence_token)
        logger.info "[Cable] rejected #{username}: name held by another session"
        reject_unauthorized_connection
      end
    end

    # A value from the browser session as it was when the socket connected.
    def session_value(key) = request.session[key]

    def disconnect
      Presence.release(username, presence_token) if username
    end
  end
end
