require "test_helper"

class Kenneymini::CatalogueTest < ActiveSupport::TestCase
  test "every entry has an asset, and the only rigged character in the palette is the shopkeeper" do
    missing = Kenneymini::Catalogue.all.reject { Rails.public_path.join("kenneymini/assets/#{it.key}.glb").exist? }
    assert_empty missing.map(&:key)
    assert_equal [ "characters/character-male-c", "shop/character-employee" ], Kenneymini::Catalogue.all.select { it.model.start_with?("character-") }.map(&:key).sort
    assert_equal "Shopkeeper", Kenneymini::Catalogue.entry("shop", "character-employee").label
  end

  test "floors and objects, with blocking defaults" do
    assert Kenneymini::Catalogue.floor?("skate", "floor-concrete")
    assert Kenneymini::Catalogue.object?("shop", "wall")
    assert Kenneymini::Catalogue.entry("shop", "wall").blocks
    assert_not Kenneymini::Catalogue.entry("forest", "plant").blocks
    assert_not Kenneymini::Catalogue.entry("shop", "wall-door-rotate").blocks, "doorways are walkable"
    assert_nil Kenneymini::Catalogue.entry("shop", "dragon")
  end

  test "everything the seed maps use is in the catalogue" do
    [ Kenneymini::SeedMap.plaza, Kenneymini::SeedMap.meeting_room ].each do |data|
      data["ground"].each { assert Kenneymini::Catalogue.floor?(it["pack"], it["model"]), it.inspect }
      data["objects"].each { assert Kenneymini::Catalogue.object?(it["pack"], it["model"]), it.inspect }
    end
  end
end
