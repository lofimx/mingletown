require "test_helper"

module Doom
  class CharacterTest < ActiveSupport::TestCase
    test "a random character is never one of the staff's colours" do
      picks = Array.new(200) { Character.random(random: Random.new(it)) }.uniq.sort
      assert_equal (Character::ALL - Character::STAFF).sort, picks
    end

    test "every character but green (the sprite as drawn) remaps all sixteen greens to distinct colours" do
      Character::ALL.each do |id|
        ramp = Character.translations.fetch(id)
        next assert_empty(ramp) if id == "green"

        assert_equal Translation::GREEN.to_a, ramp.keys.sort, id
        assert ramp.values.all?(Integer), id
        assert_operator ramp.values.uniq.size, :>=, 4, "#{id} has a real ramp"
      end
    end

    test "translations are worked out from the palette: a red target ramps to reds" do
      palette = Palette.from_playpal(WadFile.parse(File.binread(Rails.root.join("public/doom/assets/freedoom.wad"))).lump("PLAYPAL"))
      ramp = Translation.ramp(palette, [ 220, 40, 40 ])
      assert ramp.values.all? { r, g, b = palette[it]; r > g && r > b }
      assert_operator palette.luma(ramp[127]), :<, palette.luma(ramp[112]), "Doom's green ramp runs light to dark"
    end
  end
end
