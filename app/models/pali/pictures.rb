# Everyday French words with a picture, shared with the client
# (app/frontend/pali/core/Pictures.ts, which says more). Pure.
module Pali::Pictures
  DATA = JSON.parse(Rails.root.join("app/frontend/pali/core/pictures.json").read).freeze
  THINGS = DATA.fetch("things").freeze

  module_function

  # Every word, by its dictionary form.
  def words = THINGS.keys + DATA.fetch("verbs").keys

  # Whether there's a still of +word+ (those with a model of their own).
  def still?(word) = THINGS.key?(word) && !THINGS[word].key?("model")

  # Its still, under the assets URL.
  def still(word) = "pictures/#{word.gsub("œ", "oe").unicode_normalize(:nfd).gsub(/\p{M}/, "")}.png"

  # In English: "a cat".
  def name(word) = THINGS.fetch(word).fetch("en")
end
