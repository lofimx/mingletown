require "test_helper"

module Doom
  class PictureTest < ActiveSupport::TestCase
    test "encodes palette indices (nil: see-through) as a Doom picture and decodes them back, offsets too" do
      rows = [
        [ 1, nil, 3 ],
        [ nil, nil, 4 ],
        [ 5, 6, nil ]
      ]
      picture = Picture.new(width: 3, height: 3, left: 1, top: 2, pixels: rows.flatten)
      back = Picture.decode(picture.encode)

      assert_equal [ 3, 3, 1, 2 ], [ back.width, back.height, back.left, back.top ]
      assert_equal rows.flatten, back.pixels
      assert_equal 4, back.at(2, 1)
      assert_nil back.at(1, 1)
    end

    test "tall columns are split into posts of at most 128 pixels, up to vanilla's 254 rows" do
      picture = Picture.new(width: 1, height: 254, left: 0, top: 0, pixels: Array.new(254) { it % 200 })
      assert_equal picture.pixels, Picture.decode(picture.encode).pixels
      assert_raises(ArgumentError) { Picture.new(width: 1, height: 300, left: 0, top: 0, pixels: Array.new(300, 1)).encode }
    end

    test "reads community WADs' tall patches: a post that doesn't start lower counts from the last one" do
      column = [ 0, 2, 0, 7, 7, 0, 200, 1, 0, 8, 0, 100, 1, 0, 9, 0, 0xFF ].pack("C*") # rows 0-1, 200, then 200 + 100
      bytes = [ 1, 320, 0, 0, 12 ].pack("S<S<s<s<L<") + column
      picture = Picture.decode(bytes)
      assert_equal [ 7, 7 ], [ picture.at(0, 0), picture.at(0, 1) ]
      assert_equal 8, picture.at(0, 200)
      assert_equal 9, picture.at(0, 300)
    end

    test "refuses a picture whose columns point outside it" do
      assert_raises(Picture::Invalid) { Picture.decode([ 4, 4, 0, 0, 999, 999, 999, 999 ].pack("S<S<s<s<L<L<L<L<")) }
    end
  end
end
