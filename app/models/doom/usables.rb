module Doom
  # What the action button does with a Doom map object (see
  # Framework::MapRecord#usables): objects are the WAD's things Mingle Town
  # knows (Things), and their use and name come from there.
  module Usables
    def self.describe(object)
      thing = Things.get(object["type"]) or return nil
      return nil unless thing.use

      { "kind" => thing.use, "name" => thing.name, **({ "weapon" => thing.weapon } if thing.weapon) }
    end
  end
end
