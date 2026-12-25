# A time the world is set in. What's spoken in it depends on where, too:
# Pali::Region#languages(era).
# +period+ is how the HUD names it, after the place ("Jetavana · the time of the Buddha").
Pali::Era = Data.define(:key, :name, :period) do
  def self.all = self::ALL

  def self.fetch(key)
    self::ALL.find { it.key == key.to_s } or raise KeyError, "no era #{key.inspect}"
  end
end

Pali::Era::ALL = [
  Pali::Era.new(key: "ancient", name: "Ancient India, in the time of the Buddha", period: "the time of the Buddha"),
  Pali::Era.new(key: "modern", name: "Today", period: "today")
].freeze
