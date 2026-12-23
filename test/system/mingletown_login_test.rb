require "application_system_test_case"

# The login form asks only for a name; claimed names open a password box
# (mingletown/NameLogin.ts, Api::NameClaimsController).
class MingletownLoginTest < ApplicationSystemTestCase
  include KenneyminiSystemHelpers
  include AxeHelpers

  setup do
    town # the Welcome room, where new names land
    User.create!(username: "Bea", password: "hunter2hunter2")
  end

  WELCOME = "/kenneymini/spaces/town/maps/welcome".freeze

  test "a free name needs nothing more" do
    visit root_path
    fill_in "Name", with: "Lena"
    assert_no_field "Password"
    click_on "Enter"
    assert_current_path WELCOME
  end

  test "a claimed name opens its password box" do
    visit root_path
    fill_in "Name", with: "bea"
    assert_field "Password"
    assert_selector "[role=status]", text: "This name is claimed. Enter its password.", visible: :all
    assert_accessible
    fill_in "Password", with: "hunter2hunter2"
    click_on "Enter"
    assert_current_path WELCOME
  end

  test "Enter on a claimed name before the box opens says it's claimed" do
    visit root_path
    find_field("Name").send_keys("Bea", :enter)
    assert_selector "[data-testid=login-error]", text: "This name has already been claimed. Enter its password to use it."
    assert_equal "password", page.evaluate_script("document.activeElement.name")
    assert_current_path "/"
  end
end
