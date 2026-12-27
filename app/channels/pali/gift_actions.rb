module Pali
  # Handing things to people in the dream realm, so nobody depends on being
  # heard right (Pali::Gift):
  #
  #   give {x, z, item, at}: something in the bag, held out to the person
  #       there → said {npc, utterance} (« Voici de la menthe ! »), and the
  #       reply as for say; then quest {...} if they wanted it. Food is
  #       theirs at once → gave {npc, item}. npc_busy {npc} as for say.
  module GiftActions
    def give(data)
      return unless joined? && gifts?

      arrive(data)
      persona = person(data) or return
      gift = Gift.of(data["item"])
      put(persona, Language.fetch("fr"), gift.item.offer, gift:) if gift && @player.carries?(gift.item.key)
    end

    private

    def gifts? = dreaming? && @map.languages.map(&:code) == [ "fr" ]

    # A present changes hands as it's held out; what a quest wants, once they've answered.
    def hand(gift, persona)
      return unless gift.food? && @player.hand_over(gift.item.key)

      transmit({ type: "gave", npc: persona.id, item: gift.item.as_wire })
    end
  end
end
