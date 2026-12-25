require "test_helper"

class Pali::BeginningTest < ActiveSupport::TestCase
  test "in India the Village, long ago; elsewhere the country's centre, today" do
    assert_equal [ %w[ village ancient ], %w[ suttama modern ], %w[ mahi modern ], %w[ adicca modern ] ],
                 Pali::Beginning.all.map { [ it.map_slug, it.era.key ] }
    assert_equal "Dhamma Mahi", Pali::Beginning.in("france").place
    assert_nil Pali::Beginning.in("atlantis")
  end

  test "only countries whose map is open in the space" do
    pali_map("mahi").update!(deleted_at: Time.current)
    assert_equal %w[ india quebec japan ], Pali::Beginning.open_in(pali_space).map { it.region.key }
  end
end
