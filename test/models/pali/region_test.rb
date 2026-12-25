require "test_helper"

class Pali::RegionTest < ActiveSupport::TestCase
  ANCIENT = Pali::Era.fetch("ancient")
  MODERN = Pali::Era.fetch("modern")

  def codes(region, era) = Pali::Region.fetch(region).languages(era).map(&:code)

  test "each country speaks its own language today, or Pali; only India is there in the Buddha's time" do
    assert_equal %w[ pi sa ], codes("india", ANCIENT)
    assert_equal %w[ hi pi ], codes("india", MODERN)
    assert_equal %w[ fr pi ], codes("quebec", MODERN)
    assert_equal %w[ fr pi ], codes("france", MODERN)
    assert_equal %w[ ja pi ], codes("japan", MODERN)
    assert_empty codes("japan", ANCIENT)
    assert_equal [ "india" ], Pali::Region.all.select { it.era?(ANCIENT) }.map(&:key)
  end

  test "whether a language is spoken there" do
    quebec = Pali::Region.fetch("quebec")
    assert quebec.speaks?(Pali::Language.fetch("fr"), MODERN)
    assert_not quebec.speaks?(Pali::Language.fetch("hi"), MODERN)
    assert_not quebec.speaks?(Pali::Language.fetch("fr"), ANCIENT)
  end

  test "its own language's words are marked as spoken there; Pali's aren't" do
    fr = Pali::Language.fetch("fr")
    assert_equal %w[ fr-CA fr-FR ], %w[ quebec france ].map { Pali::Region.fetch(it).locale_of(fr) }
    assert_nil Pali::Region.fetch("france").locale_of(Pali::Language.fetch("pi"))
  end

  test "unknown regions raise; without one, it's India" do
    assert_raises(KeyError) { Pali::Region.fetch("narnia") }
    assert_equal "India", Pali::Region.fetch(Pali::Region::DEFAULT).name
  end

  test "each waking one has a centre with a map, whose hall leads to the others" do
    assert_equal Pali::Region.waking.to_h { [ it.centre, it.key ] }, Pali::SeedMap::CENTRES.transform_values { it[:region] }
  end
end
