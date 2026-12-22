# Where controllers' `rate_limit` counters live: Rails.cache (Solid Cache in
# production, shared by every app process). Tests swap in a fresh MemoryStore
# to exercise the limits; otherwise the test cache is a null store, so limits
# never trip in unrelated tests.
module RateLimits
  mattr_accessor :store

  # Attempts allowed per window.
  LOGIN_PER_IP = 10
  LOGIN_PER_NAME = 20
  PASSWORD_PER_IP = 10
  EMAIL_PER_IP = 5
  EMAIL_PER_NAME = 3
  NAME_LOOKUPS_PER_IP = 60 # the login form asks as you type (debounced)
  WINDOW = 5.minutes
  NAME_WINDOW = 15.minutes
  LOOKUP_WINDOW = 1.minute

  def self.increment(...) = (store || Rails.cache).increment(...)

  # The message for anyone who hits a limit (429).
  MESSAGE = "Too many attempts. Please wait a few minutes and try again.".freeze
end
