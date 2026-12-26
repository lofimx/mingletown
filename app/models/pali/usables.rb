module Pali
  # What the action button does with a Pali map object (see
  # Framework::MapRecord#usables): its catalogue use and name, and the verb
  # the button says (the catalogue's, if it gives one). Someone to talk to
  # (npc) is named in Latin letters, with their persona and their name in
  # each language they speak. Something to
  # take names the item it gives (Catalogue items), with the item's verb
  # ("lead" an animal). A place to meditate says where meditating there can
  # take you (travel: [{to, label, flag}]; the arrival points stay on the server).
  # A sign in French brings its words, to look up (Pali::Signs).
  module Usables
    def self.describe(object)
      model = Catalogue.model(object["model"]) or return nil
      return { "kind" => "enchanted", "name" => model.name, "verb" => "use magic on" } if object["spell"]
      return { "kind" => "locked", "name" => model.name, "verb" => "look at" } if object["guard"] || object["tune"]
      return { "kind" => "bell", "name" => model.name, "verb" => "ring", "note" => object["note"] } if object["note"]
      case model.use
      when nil then nil
      when "npc" then npc(object)
      when "take" then take(object)
      when "sign" then { "kind" => "sign", "name" => model.name, **Signs.describe(object.dig("sign", "text")) }
      else
        travel = model.use == "meditate" ? Travel.offered(object) : []
        { "kind" => model.use, "name" => model.name, **({ "verb" => model.verb } if model.verb),
          **({ "travel" => travel } if travel.any?) }
      end
    end

    def self.npc(object)
      persona = Persona.all.find { it.id == object["npc"] } or return nil
      { "kind" => "npc", "name" => persona.latin_name, "npc" => persona.id, "names" => persona.names, "voice" => persona.voice }
    end

    def self.take(object)
      item = Catalogue.item(object["item"]) or return nil
      { "kind" => "take", "name" => item.name, "verb" => item.verb, "item" => item.key, "follows" => item.follows }
    end
  end
end
