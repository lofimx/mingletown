# The merveilles: fifty little round creatures from the world's folktales,
# to collect (app/frontend/pali/core/merveilles.json, shared with the
# client; script/pali/models/merveilles.ts builds them). name: what it's
# called; kind: what it is, in French, with its article; line: a short
# French sentence about it; and all of it in English. Values.
#
# Folklore only: no gods, and nothing sacred to a living religion or to
# Indigenous people.
Pali::Merveille = Data.define(:key, :name, :kind, :en, :from, :line, :line_en) do
  def self.all = @all ||= JSON.parse(Rails.root.join("app/frontend/pali/core/merveilles.json").read).map { |key, m| new(key:, **m.symbolize_keys) }.freeze

  def self.find(key) = all.find { it.key == key.to_s }

  # One for someone who has +had+ (keys): one they haven't, while there is one.
  def self.pick(had, random: Random.new) = (all.reject { had.include?(it.key) }.presence || all).sample(random:)

  def as_wire = to_h
end
