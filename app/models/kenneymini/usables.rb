module Kenneymini
  # What the action button does with a Kenney Mini map object (see
  # Framework::MapRecord#usables). Hand-written here, because catalogue.yml is
  # generated. Banners are Kenney Mini's signs (Steven, 2026-12-19). The chest
  # model has its own open and close animations. The arena's weapon rack holds
  # weapons; weapons lying about can be taken (Weapons::MODELS). The shop
  # pack's employee is a shopkeeper (Framework::Shop), served across a counter
  # (Framework::Reach); a cash register is just a counter (Steven, 2026-12-21).
  # Security is someone to talk to (npc): the Welcome room's greeter, whose
  # words are set in the editor; the client opens a pretend call
  # (plans/2026-12-22-1-simpler-onboarding.md).
  module Usables
    KINDS = {
      "dungeon/chest" => "chest",
      "dungeon/barrel" => "barrel",
      "dungeon/pot" => "small",
      "shop/shopping-basket" => "small",
      "dungeon/banner" => "sign",
      "arena/banner" => "sign",
      "arena/weapon-rack" => "rack",
      "shop/character-employee" => "shop",
      "characters/character-male-c" => "npc"
    }.freeze

    def self.describe(object)
      model = "#{object['pack']}/#{object['model']}"
      weapon = Weapons::MODELS[model]
      kind = KINDS[model] || ("weapon" if weapon) or return nil
      { "kind" => kind, "name" => weapon ? Framework::Weapons.get(weapon).name : Catalogue.entry(object["pack"], object["model"]).label,
        **({ "weapon" => weapon } if weapon) }
    end
  end
end
