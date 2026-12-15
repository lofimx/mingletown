# One row per online name. A row is "fresh" while its holder keeps heartbeating;
# stale rows are treated as free, so a crashed client never locks a name for long.
class Presence < ApplicationRecord
  STALE_AFTER = 45.seconds

  scope :fresh, -> { where(last_seen_at: STALE_AFTER.ago..) }

  def self.held_by_other?(username, token)
    fresh.where(username_key: username.key).where.not(token: token).exists?
  end

  # Takes the name for +token+. Returns false if someone else holds it (fresh).
  # +force+ lets a claimed name's password holder take over their own name.
  def self.claim(username, token:, force: false)
    transaction do
      row = lock.find_by(username_key: username.key)
      if row.nil?
        create!(username: username.display, username_key: username.key, token: token, last_seen_at: Time.current)
      elsif row.token == token || force || row.last_seen_at < STALE_AFTER.ago
        row.update!(username: username.display, token: token, world: nil, location: nil, last_seen_at: Time.current)
      else
        return false
      end
    end
    true
  rescue ActiveRecord::RecordNotUnique
    false
  end

  # Refreshes the holder's lease. Returns false if the name was taken over.
  def self.heartbeat(username, token)
    where(username_key: username.key, token: token).update_all(last_seen_at: Time.current).positive?
  end

  def self.locate(username, token, world:, location:)
    where(username_key: username.key, token: token)
      .update_all(world: world, location: location, last_seen_at: Time.current).positive?
  end

  def self.release(username, token)
    where(username_key: username.key, token: token).delete_all
  end

  def self.online_keys(world:, location:)
    fresh.where(world: world, location: location).pluck(:username_key)
  end
end
