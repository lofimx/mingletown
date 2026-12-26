module Pali
  # Someone a quest has you bring to somebody (Quest#escort: Noisette, to her
  # brother). Once its step +from+ is done they follow the player, on every
  # map of their era; once the quest is done they stay at its x, z, beside
  # whoever they were brought to. Only that player sees it: for anyone else
  # they're where they always were.
  Escort = Data.define(:quest, :persona, :state, :map, :x, :z, :rot) do
    # Everyone +player+ has brought along so far.
    def self.of(player)
      states = QuestState.where(player:).index_by(&:quest)
      Quest.all.select(&:escort).filter_map do |quest|
        way = quest.escort
        state = states[quest.id] or next
        next unless state.done? || state.step > quest.steps.index { it.id == way.from }

        new(quest: quest.id, persona: Persona.fetch(way.npc), state: state.done? ? "settled" : "following", map: way.map, x: way.x, z: way.z, rot: way.rot)
      end
    end

    # The persona now at +x+, +z+ of +map+ for +player+, or nil.
    def self.settled_at(player, map, x, z) = of(player).find { it.settled? && it.map == map.slug && [ it.x, it.z ] == [ x, z ] }&.persona

    def settled? = state == "settled"

    # For the client: who, where, and what talking to them needs (a map's npc usable).
    def as_wire = { state:, map:, rot:, model: persona.model, era: persona.era.key, usable: { x:, z:, **Usables.npc({ "npc" => persona.id }).symbolize_keys } }
  end
end
