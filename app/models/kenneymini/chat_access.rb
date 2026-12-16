module Kenneymini
  # Pure decision: may +reader+ read and post in +room+, and from when?
  #
  #   space  everyone in the space you're in
  #   map    only the map you're on
  #   call   participants only; posting only while you're in that call (else a read-only archive)
  #   dm     the two participants. An unclaimed name's DMs belong to the browser
  #          holding its DM lock. A claimed name's password protects it, but if
  #          this browser doesn't hold the lock it only sees DMs since the claim.
  class ChatAccess
    Decision = Data.define(:read, :write, :since, :reason) do
      def self.allow(since: nil) = new(read: true, write: true, since: since, reason: nil)
      def self.deny(reason) = new(read: false, write: false, since: nil, reason: reason)
      def self.read_only(reason) = new(read: true, write: false, since: nil, reason: reason)
    end

    # dm_lock: the reader's DmLock (nil if none); claimed_user: their User if the name is claimed.
    def self.decide(reader:, room:, space_id:, map_id:, call_token: nil, call_thread: nil, claimed_user: nil, dm_lock: nil, browser_secret: nil)
      return Decision.deny("unknown room") if room.nil?

      case room.kind
      when "space" then room.id == space_id.to_s ? Decision.allow : Decision.deny("not in this space")
      when "map" then room.id == map_id.to_s ? Decision.allow : Decision.deny("not on this map")
      when "call"
        return Decision.deny("not in this call") unless call_thread&.participant?(reader)

        room.id == call_token ? Decision.allow : Decision.read_only("archived")
      when "dm"
        return Decision.deny("not your conversation") unless room.participant_keys.include?(reader.key)

        dm(claimed_user, dm_lock, browser_secret)
      end
    end

    def self.dm(claimed_user, dm_lock, browser_secret)
      held = dm_lock.nil? || dm_lock.held_by?(browser_secret)
      if claimed_user
        Decision.allow(since: held ? nil : claimed_user.created_at)
      else
        held ? Decision.allow : Decision.deny("locked")
      end
    end
  end
end
