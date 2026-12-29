# A kind of monster in the dream realm (monsters.yml). Pure. Each player
# meets their own: the browser moves it about its home cell, and the server
# decides what hits it and when it's beaten (Pali::Deed keeps its wounds).
# A boss has a finish: a spell without which it never loses its last heart,
# and which, then, makes it a friend for good. Its breath is a circle marked
# on the ground a moment before it lands (the client's core/Breath.ts).
Pali::Monster = Data.define(:id, :name, :words, :model, :hearts, :weak, :magic_only, :coins, :speed, :sight, :exit, :finish, :size, :heals, :breath) do
  def self.all
    @all ||= YAML.load_file(self::FILE).map do |id, data|
      new(id:, name: data.fetch("name"), words: data.fetch("words"), model: data.fetch("model"), hearts: data.fetch("hearts"), weak: data["weak"],
          magic_only: data["magic_only"] == true, coins: data.fetch("coins"), speed: data.fetch("speed"), sight: data.fetch("sight"), exit: data.fetch("exit"),
          finish: data["finish"], size: data.fetch("size", 0), heals: data.fetch("heals", self::HEALS), breath: data["breath"]&.freeze)
    end.freeze
  end

  def self.fetch(id) = all.find { it.id == id.to_s } || raise(KeyError, "no monster #{id.inspect}")

  # Whether a monster beaten at +at+ is back.
  def self.back?(at, now:) = now - at >= self::AWAY

  # The wounds it still has, +wounds+ of them dealt at +at+: left alone a while, it's well again.
  def wounds_now(wounds, at, now:) = now - at >= heals ? 0 : wounds

  # The hearts +spell+ costs it: a boss's finish costs it nothing until its last.
  def harm(spell)
    return 0 if finish && spell == finish

    Array(weak).include?(spell) ? self.class::STRONG : 1
  end

  # Whether +spell+, with +left+ hearts to go, makes it a friend.
  def befriended_by?(spell, left) = !finish.nil? && spell == finish && left <= 1

  # The hearts it keeps after +harm+, of the +left+ it had: a boss, always one.
  def after(left, harm) = [ left - harm, finish ? 1 : 0 ].max

  # For the client: how it looks, moves and is told of.
  def as_wire = { id:, name:, words:, model:, hearts:, speed:, sight:, magic_only:, exit:, size:, breath:, boss: !finish.nil? }.compact
end

Pali::Monster::FILE = Rails.root.join("app/models/pali/monsters.yml")
Pali::Monster::AWAY = 10.minutes
Pali::Monster::HEALS = 30 # seconds
Pali::Monster::STRONG = 2
# How far from its home cell it follows you (the client's core/Monsters.ts keeps to it too).
Pali::Monster::LEASH = 5
