module Kenneymini
  # Pure decision: may someone enter a space, and may they moderate it?
  #
  #   public, unlisted   everyone enters (unlisted just isn't listed)
  #   private/members    members and moderators only
  #   private/password   also anyone holding a pass for the current password
  #   deleted            nobody enters; its moderators may still restore it
  #
  # role: "moderator", "member" or nil, already checked for being live (an
  # unclaimed name's entry only counts in the browser session it was bound to).
  # World moderators moderate (and so enter) every space.
  module SpaceAccess
    Decision = Data.define(:enter, :moderate, :reason)

    def self.decide(visibility:, access:, deleted:, role:, world_moderator:, pass:)
      moderate = world_moderator || role == "moderator"
      return Decision.new(enter: false, moderate: moderate, reason: "closed") if deleted
      return Decision.new(enter: true, moderate: moderate, reason: nil) if visibility != "private" || moderate || role

      if access == "password"
        Decision.new(enter: pass, moderate: false, reason: pass ? nil : "password")
      else
        Decision.new(enter: false, moderate: false, reason: "members_only")
      end
    end
  end
end
