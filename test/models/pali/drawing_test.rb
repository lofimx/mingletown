require "test_helper"

class Pali::DrawingTest < ActiveSupport::TestCase
  PNG = Rails.root.join("test/fixtures/files/pali_goat.png").binread.b.freeze

  test "a picture is kept as only what draws it" do
    text = "Comment\0Zoe lives here"
    chunk = [ text.bytesize ].pack("N") + "tEXt" + text + [ Zlib.crc32("tEXt#{text}") ].pack("N")
    told = PNG.dup.insert(33, chunk.b) # after IHDR
    assert_equal Pali::Drawing::Png.clean(PNG), Pali::Drawing::Png.clean("#{told}and more after the end")
    assert_not_includes Pali::Drawing::Png.clean(told), "Zoe"
  end

  test "anything else is refused: another format, cut short, damaged, or too big" do
    [ "GIF89a", "", PNG[0, PNG.bytesize / 2], PNG.sub("IDAT", "IDOT"), resized(5000) ].each { |bytes| assert_nil Pali::Drawing::Png.clean(bytes) }
  end

  test "one each on the wall, the latest; taken down, it's gone until another is hung" do
    rae = Pali::Player.for(username("Rae"))
    first = hang(rae, words: "liberté")
    second = hang(rae, image: PNG)
    assert_equal first.id, second.id
    assert_nil second.reload.words
    assert_equal [ second.id ], Pali::Drawing.wall("seguin").map(&:id)

    second.take_down(by: "Ada")
    assert_empty Pali::Drawing.wall("seguin")
    hang(rae, words: "le courage")
    assert_equal 1, Pali::Drawing.wall("seguin").size
  end

  test "a verdict must say everything; only what's fit and about the story hangs" do
    verdict = { seen: "A goat.", fit: true, fits_story: true, comment: "Jolie chèvre !", comment_english: "Nice goat!" }
    assert Pali::Drawing::Check.parse(verdict.to_json).hang?
    assert_not Pali::Drawing::Check.parse(verdict.merge(fit: false).to_json).hang?
    assert_not Pali::Drawing::Check.parse(verdict.merge(fits_story: false).to_json).hang?
    assert_nil Pali::Drawing::Check.parse(verdict.except(:fit).to_json)
    assert_nil Pali::Drawing::Check.parse("yes")
  end

  private

  def hang(player, **made) = Pali::Drawing.hang(player, "seguin", seen: "Something.", **made)

  def resized(side)
    header = [ side, side ].pack("NN") + PNG.byteslice(24, 5)
    PNG.byteslice(0, 16) + header + [ Zlib.crc32("IHDR#{header}".b) ].pack("N") + PNG.byteslice(33..)
  end
end
