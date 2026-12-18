module Framework
  # Locks an unclaimed name's DMs to the first browser that uses them. Stores a
  # digest of that browser's secret (the session's browser_secret). Included by
  # each world's DmLock.
  module DmLockRecord
    extend ActiveSupport::Concern

    class_methods do
      def digest(secret) = Digest::SHA256.hexdigest(secret.to_s)

      def for(username) = find_by(username_key: username.key)

      # Takes the lock for +secret+ if nobody holds it. Returns the lock (whoever holds it).
      def acquire(username, secret)
        return self.for(username) if secret.blank?

        create_with(lock_digest: digest(secret)).find_or_create_by!(username_key: username.key)
      rescue ActiveRecord::RecordNotUnique
        self.for(username)
      end
    end

    def held_by?(secret) = secret.present? && ActiveSupport::SecurityUtils.secure_compare(lock_digest, self.class.digest(secret))
  end
end
