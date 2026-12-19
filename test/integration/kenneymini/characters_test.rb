require "test_helper"

class Kenneymini::CharactersTest < ActionDispatch::IntegrationTest
  setup do
    plaza
    log_in "Pat"
  end

  test "first-time players see no character selected, and every radio is required" do
    get new_kenneymini_character_path
    assert_select "input[name=character]", Kenneymini::Character::ALL.size
    assert_select "input[name=character][checked]", 0
    assert_select "input[name=character]:not([required])", 0
  end

  test "returning players see their current character selected" do
    Kenneymini::Player.for(username("Pat")).update!(character: "character-robot")
    get new_kenneymini_character_path
    assert_select "input[name=character][checked]", 1
    assert_select "input[name=character][value=character-robot][checked]"
  end

  test "submitting without a character asks again instead of looping silently" do
    post kenneymini_character_path
    assert_redirected_to new_kenneymini_character_path
    assert_equal "Pick one of the characters.", flash[:alert]
    assert_nil Kenneymini::Player.for(username("Pat")).character
  end

  test "an unknown character is rejected" do
    post kenneymini_character_path, params: { character: "character-dragon" }
    assert_redirected_to new_kenneymini_character_path
    assert_equal "Pick one of the characters.", flash[:alert]
  end

  test "the character page is where coins show (never the main screen)" do
    claimed("Dee")
    log_in "Dee", password: "hunter2hunter2"
    Kenneymini::Player.for(username("Dee")).update!(coins: 1240)
    get new_kenneymini_character_path
    assert_select "[data-testid=coins]", /Coins: 1,240/
    assert_select "[data-testid=coins]", text: /Claim your name/, count: 0

    delete session_path
    log_in "Zed"
    get new_kenneymini_character_path
    assert_select "[data-testid=coins]", /Coins: 0.*Claim your name/m
  end
end
