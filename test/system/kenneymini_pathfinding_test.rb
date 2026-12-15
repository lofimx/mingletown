require "application_system_test_case"

# Click-to-move finds its way around walls and through doors.
class KenneyminiPathfindingTest < ApplicationSystemTestCase
  include KenneyminiSystemHelpers

  setup { plaza }

  test "clicking the portal from inside the shop walks out through the shop door" do
    # (6, 4) is inside Plaza's shop. A straight line from there to the portal at
    # (10, 12) runs into the shop's front wall; the door is at (5, 6).
    Kenneymini::Player.for(username("Alice")).update!(character: "character-knight", map: plaza, x: 6, z: 4, facing: 0)
    log_in_as "Alice"
    click_on "Enter Kenney Mini"
    join :without_media
    assert_equal "6,4", self_cell

    take_portal "Meeting Room", to: "meeting-room"
  end
end
