# A browser-session cookie (no expiry): closing the browser logs you out.
# Action Cable reads this session (via request.session) to identify sockets.
Rails.application.config.session_store :cookie_store, key: "_mingletown_session"
