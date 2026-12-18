require "test_helper"

# Mingle Town's own "Create a space": it knows the worlds only through World.
class SpacesTest < ActionDispatch::IntegrationTest
  test "Mingle Town's Create a space asks which world first" do
    log_in "Pat"
    get new_space_path
    assert_response :success
    assert_select "a[href='/kenneymini/spaces/new']", "Create a space in Kenney Mini"
    assert_select "a[href='/kenneytiny/spaces/new']", "Create a space in Kenney Tiny"
    get new_space_path(world: "kenneytiny")
    assert_redirected_to "/kenneytiny/spaces/new"
  end

  test "the admin page is for admins only" do
    log_in "Pat"
    get admin_path
    assert_response :not_found
  end
end
