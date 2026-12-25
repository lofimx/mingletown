# Magic in the dream realm: a spell is a word in the language spoken there
# (a Catalogue item with a "spell"), and saying it casts it. What was said,
# typed or heard counts if the word is in it, whatever its accents, capitals
# and marks. Pure; the client's core/Spells.ts reads them the same way.
module Pali::Spells
  REACH = 2.5 # cells, to what a spell clears away
  RANGE = 4.5 # cells, to a monster

  module_function

  # The spell among +known+ (items) that +text+ says, or nil.
  def said(text, known)
    heard = " #{plain(text)} "
    known.find { |item| item.spell && item.words.values.any? { heard.include?(" #{plain(it)} ") } }
  end

  def plain(text)
    text.to_s.unicode_normalize(:nfd).gsub(/\p{Mn}/, "").downcase.gsub(/[^\p{L}\p{N}]+/, " ").strip
  end
end
