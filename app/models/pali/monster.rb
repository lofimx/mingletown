# A kind of monster in the dream realm (monsters.yml). Pure. Each player
# meets their own: the browser moves it about its home cell, and the server
# decides what hits it and when it's beaten (Pali::Deed keeps its wounds).
Pali::Monster = Data.define(:id, :name, :words, :model, :hearts, :weak, :magic_only, :coins, :speed, :sight, :exit) do
  def self.all
    @all ||= YAML.load_file(self::FILE).map do |id, data|
      new(id:, name: data.fetch("name"), words: data.fetch("words"), model: data.fetch("model"), hearts: data.fetch("hearts"), weak: data["weak"],
          magic_only: data["magic_only"] == true, coins: data.fetch("coins"), speed: data.fetch("speed"), sight: data.fetch("sight"), exit: data.fetch("exit"))
    end.freeze
  end

  def self.fetch(id) = all.find { it.id == id.to_s } || raise(KeyError, "no monster #{id.inspect}")

  # Whether a monster beaten at +at+ is back.
  def self.back?(at, now:) = now - at >= self::AWAY

  # The wounds it still has, +wounds+ of them dealt at +at+: left alone a while, it's well again.
  def self.wounds_now(wounds, at, now:) = now - at >= self::HEALS ? 0 : wounds

  # The hearts +spell+ costs it.
  def harm(spell) = spell == weak ? self.class::STRONG : 1

  # For the client: how it looks, moves and is told of.
  def as_wire = { id:, name:, words:, model:, hearts:, speed:, sight:, magic_only:, exit: }
end

Pali::Monster::FILE = Rails.root.join("app/models/pali/monsters.yml")
Pali::Monster::AWAY = 10.minutes
Pali::Monster::HEALS = 30.seconds
Pali::Monster::STRONG = 2
# How far from its home cell it follows you (the client's core/Monsters.ts keeps to it too).
Pali::Monster::LEASH = 5
