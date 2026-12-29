module Framework
  # A chat room's identity, parsed from / formatted to its key. Immutable value.
  #
  #   space:<id>            everyone in that space
  #   map:<id>              everyone on that map (<id>.<player>: in that player's own)
  #   dm:<key>|<key>        two people (name keys, sorted)
  #   call:<token>          a click-to-call group's thread
  ChatRoom = Data.define(:kind, :id) do
    KINDS = %w[ space map dm call ].freeze

    def self.space(id) = new(kind: "space", id: id.to_s)
    def self.map(id) = new(kind: "map", id: id.to_s)
    def self.call(token) = new(kind: "call", id: token)

    def self.dm(a, b)
      new(kind: "dm", id: [ Username.key_for(a), Username.key_for(b) ].sort.join("|"))
    end

    # Returns nil for anything malformed.
    def self.parse(key)
      kind, id = key.to_s.split(":", 2)
      case kind
      when "space" then space(id) if id.to_s.match?(/\A[0-9]+\z/)
      when "map" then map(id) if id.to_s.match?(/\A[0-9]+(\.[0-9]+)?\z/)
      when "call" then call(id) if id.to_s.match?(/\A[0-9a-f-]{36}\z/)
      when "dm"
        a, b = id.to_s.split("|", 2)
        dm(a, b) if [ a, b ].all? { Username.new(it).valid? } && a != b
      end
    end

    def key = "#{kind}:#{id}"

    def dm? = kind == "dm"

    def participant_keys = dm? ? id.split("|") : []

    # For a DM, the other person's name key.
    def other_key(reader_key) = (participant_keys - [ reader_key ]).first
  end
end
