# A display name chosen at login. Names compare case-insensitively via #key.
class Username
  FORMAT = /\A[A-Za-z0-9_\-]{2,20}\z/

  attr_reader :display

  def initialize(raw)
    @display = raw.to_s.strip
  end

  def self.key_for(raw) = new(raw).key

  def key = display.downcase

  def valid? = FORMAT.match?(display)

  def to_s = display

  def ==(other) = other.is_a?(Username) && key == other.key
  alias eql? ==

  def hash = key.hash
end
