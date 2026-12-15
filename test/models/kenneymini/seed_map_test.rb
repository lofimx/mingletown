require "test_helper"

class Kenneymini::SeedMapTest < ActiveSupport::TestCase
  setup { @data = Kenneymini::SeedMap.plaza }

  test "covers every cell with ground" do
    assert_equal @data["width"] * @data["height"], @data["ground"].size
  end

  test "the spawn cell is free of blocking objects" do
    spawn = @data["spawn"]
    blocked = @data["objects"].select { |o| o["blocks"] }.map { |o| [ o["x"], o["z"] ] }
    assert_not_includes blocked, [ spawn["x"], spawn["z"] ]
  end

  test "every model it uses exists in the imported assets" do
    models = (@data["ground"] + @data["objects"]).map { |p| "#{p['pack']}/#{p['model']}" }.uniq
    missing = models.reject { |m| Rails.public_path.join("kenneymini/assets/#{m}.glb").exist? }
    assert_empty missing
  end

  test "rooms have a doorway" do
    walls = @data["objects"].select { |o| o["model"] == "wall" }.map { |o| [ o["x"], o["z"] ] }
    assert_not_includes walls, [ 5, 6 ]
    assert_not_includes walls, [ 14, 6 ]
  end
end
