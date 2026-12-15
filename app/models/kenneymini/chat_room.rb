module Kenneymini
  # A chat room's identity, parsed from / formatted to its key. Immutable value.
  #
  #   world                 everyone in Kenney Mini
  #   map:<slug>            everyone on that map
  #   dm:<key>|<key>        two people (name keys, sorted)
  #   call:<token>          a click-to-call group's thread
  ChatRoom = Data.define(:kind, :id) do
    KINDS = %w[ world map dm call ].freeze

    def self.world = new(kind: "world", id: nil)
    def self.map(slug) = new(kind: "map", id: slug)
    def self.call(token) = new(kind: "call", id: token)

    def self.dm(a, b)
      new(kind: "dm", id: [ Username.key_for(a), Username.key_for(b) ].sort.join("|"))
    end

    # Returns nil for anything malformed.
    def self.parse(key)
      kind, id = key.to_s.split(":", 2)
      case kind
      when "world" then world if id.nil?
      when "map" then map(id) if id.to_s.match?(/\A[a-z0-9-]+\z/)
      when "call" then call(id) if id.to_s.match?(/\A[0-9a-f-]{36}\z/)
      when "dm"
        a, b = id.to_s.split("|", 2)
        dm(a, b) if [ a, b ].all? { Username.new(it).valid? } && a != b
      end
    end

    def key = id ? "#{kind}:#{id}" : kind

    def dm? = kind == "dm"

    def participant_keys = dm? ? id.split("|") : []

    # For a DM, the other person's name key.
    def other_key(reader_key) = (participant_keys - [ reader_key ]).first
  end
end
