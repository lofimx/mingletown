require "test_helper"

class Pali::CastleVisitsTest < ActionDispatch::IntegrationTest
  setup do
    log_in "Pat"
    @player = Pali::Player.for(username("Pat"))
    @player.update!(character: "indigo")
    @grounds = pali_map("chateau")
    @player.enter(@grounds, at: { "x" => 12, "z" => 5 })
    Pali::Deed.note(@player, @grounds, 12, 6, "cleared")
  end

  def friend(won:)
    Pali::Player.for(username("Ola")).tap do |ola|
      Pali::Castle.of(ola).update!(won_at: Time.current) if won
      ola.enter(@grounds)
      Presence.claim(username("Ola"), token: "t2")
      Presence.locate(username("Ola"), "t2", world: "pali", location: @grounds.location)
    end
  end

  def go_in(**params) = get(pali_space_map_path(pali_space, pali_map("chateau-bottes"), from: "chateau", **params))

  test "through the door, into your own castle" do
    go_in
    assert_response :success
    assert @player.reload.at_home?
    assert_select "[data-testid=host]", 0
    assert_select "[data-portal-to=chateau-toilettes]"
    assert_select "[data-portal-to=chateau-grotte]", 0
  end

  test "into a friend's, once they've won it" do
    friend(won: true)
    go_in chez: "ola"
    assert_equal "Ola", @player.reload.host.username.to_s
    assert_select "[data-testid=host]", text: "Chez Ola"
  end

  test "never into one that isn't won, or whose owner isn't here: into your own instead" do
    friend(won: false)
    go_in chez: "ola"
    assert @player.reload.at_home?
    go_in chez: "nobody"
    assert @player.reload.at_home?
  end

  test "having come by zipline, the page says so" do
    @player.enter(pali_map("chateau-cuisine"), at: { "x" => 8, "z" => 11 })
    get pali_space_map_path(pali_space, pali_map("chateau-cuisine"), by: "zip")
    assert_select "#pl-game[data-landed=zip]"
  end
end
