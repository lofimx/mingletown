module Pali
  # Taking a thing from the world into the bag (a map object carrying a
  # Catalogue item: Pali::Usables "take"). Something already carried can't
  # be taken again. A quest item is only taken while one of the player's
  # quests wants it, and taking it finishes that step (Pali::Quests#act);
  # anything else simply goes in the bag. In the dream realm, what you took
  # is gone from there for good (+taken+: Pali::Deed), so nothing is had twice.
  module Taking
    # outcome: the quest step it finished; kept: in the bag, no quest;
    # refused: "carried" or "not_now".
    Result = Data.define(:outcome, :kept, :refused)

    def self.call(player, item, taken: false)
      return Result.new(outcome: nil, kept: false, refused: "carried") if taken || player.carries?(item.key)

      unless item.quest
        kept = player.keep(item.key)
        return Result.new(outcome: nil, kept:, refused: kept ? nil : "carried")
      end
      outcome = Quests.new(player).act("take", item: item.key)
      Result.new(outcome:, kept: false, refused: outcome ? nil : "not_now")
    end
  end
end
