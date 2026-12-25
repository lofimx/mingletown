require "test_helper"

class Pali::DreamGatesTest < ActionDispatch::IntegrationTest
  setup do
    post session_path, params: { username: "Pat" }
    @player = Pali::Player.for(username("Pat"))
    @player.update!(character: "indigo")
  end

  def go(slug, **params) = get(pali_space_map_path(pali_space, pali_map(slug), **params))

  test "the dream can't be entered by its address" do
    @player.enter(pali_map("village"))
    go "lapin-perdu"
    assert_response :redirect
    assert_equal "village", @player.reload.map.slug
  end

  test "a closed gate stays closed until you carry what it needs" do
    @player.enter(pali_map("lapin-perdu"))
    go "lapin-perdu-place", from: "lapin-perdu"
    assert_response :redirect
    @player.keep("cle-barriere")
    go "lapin-perdu-place", from: "lapin-perdu"
    assert_response :success
    assert_equal "lapin-perdu-place", @player.reload.map.slug
  end

  test "naming a map next door you aren't on doesn't let you in" do
    @player.enter(pali_map("village"))
    @player.keep("panier")
    go "route", from: "lapin-perdu-place"
    assert_response :redirect
  end

  test "having fallen asleep, the page takes you in where you woke" do
    @player.enter(pali_map("lapin-perdu"), at: { "x" => 3, "z" => 9 })
    go "lapin-perdu", sleep: "asleep"
    assert_response :success
    assert_equal [ 3.0, 9.0 ], @player.reload.then { [ it.x, it.z ] }
  end
end
