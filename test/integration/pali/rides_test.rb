require "test_helper"

# The underground rollercoaster's page and what it answers.
class Pali::RidesTest < ActionDispatch::IntegrationTest
  include FakeOpenRouter::Helpers

  setup do
    @space = pali_space
    log_in "Rae"
    post pali_character_path, params: { character: "leaf" }
    @player = Pali::Player.find_by!(username_key: "rae")
    @station = pali_map("egouts-lapin-perdu")
    @player.enter(@station)
    @ride = Pali::Ride.board(@player, @station.coaster_at(12, 6))
  end

  def url(action = nil) = [ pali_space_ride_path(@space), action ].compact.join("/")

  def json = JSON.parse(response.body)

  def ask(action, **params) = post(url(action), params:, as: :json)

  def sorting(answer, status: 200)
    fake = FakeOpenRouter.new.on("/models", body: { data: [] })
    fake.on("chat/completions", status:, body: { choices: [ { message: { content: { order: answer }.to_json } } ], usage: { cost: 0.0001 } })
    with_open_router(fake) { yield fake }
  end

  test "the page of your ride; the station's map leads back to it; with none, you're sent to the space" do
    get url
    assert_response :success
    assert_select "#pl-ride[data-config]"
    get pali_space_map_path(@space, @station)
    assert_redirected_to url
    @ride.destroy!
    get url
    assert_redirected_to pali_space_path(@space)
    ask :order, kind: "meal", dish: "pizza"
    assert_equal [ 404, "no_ride" ], [ response.status, json["error"] ]
  end

  test "how it's going is kept" do
    patch url, params: { progress: 0.05, speed: "slow", reclined: true, asleep: false }, as: :json
    assert_equal [ 0.05, "slow", true, false ], json.values_at("progress", "speed", "reclined", "asleep")
    assert_equal "slow", @ride.reload.speed
  end

  test "a dish from the menu goes in your bag: one meal and one snack a trip" do
    ask :order, kind: "meal", dish: "pizza"
    assert_equal [ "Voilà une pizza ! Bon appétit !", "pizza", true ], [ json["say"]["fr"], json["item"]["key"], json["ride"]["meal"] ]
    ask :order, kind: "meal", dish: "riz"
    assert_equal "served", json["error"]
    ask :order, kind: "snack", dish: "pomme"
    assert_equal %w[ pizza pomme ], @player.reload.bag
  end

  test "one you still have doesn't use up your meal" do
    @player.keep("pizza")
    ask :order, kind: "meal", text: "pizza"
    assert_equal [ nil, false ], [ json["item"], json["ride"]["meal"] ]
    assert_match "Tu as encore une pizza", json["say"]["fr"]
  end

  test "an order naming a dish needs no model" do
    sorting("other") do |fake|
      ask :order, kind: "snack", text: "An apple, please"
      assert_equal "pomme", json["item"]["key"]
      assert_empty fake.sent("chat/completions")
    end
  end

  test "any other food is a covered dish; what isn't food is kindly refused, and you may ask again" do
    sorting("not_food") do
      ask :order, kind: "meal", text: "a chair"
      assert_equal [ nil, false ], [ json["item"], json["ride"]["meal"] ]
      assert_match "Choisis autre chose", json["say"]["fr"]
    end
    sorting("other") do |fake|
      ask :order, kind: "meal", text: "star soufflé"
      assert_equal "repas", json["item"]["key"]
      assert_equal "deny", fake.sent("chat/completions").sole.json.dig("provider", "data_collection")
    end
  end

  test "misspelt, sorted into a dish; with no model, or one that fails, it's food" do
    sorting("hamburger") do
      ask :order, kind: "meal", text: "ambourgueur"
      assert_equal "hamburger", json["item"]["key"]
    end
    sorting("x", status: 500) do
      ask :order, kind: "snack", text: "zorgleberry"
      assert_equal "gouter", json["item"]["key"]
    end
  end

  test "an empty order, or an unknown kind, is refused" do
    ask :order, kind: "meal", text: "  "
    assert_equal "format", json["error"]
    ask :order, kind: "drink", dish: "pizza"
    assert_equal "format", json["error"]
  end

  test "a merveille from halfway, once" do
    ask :merveille
    assert_equal "not_yet", json["error"]
    @ride.update!(progress: 0.5)
    ask :merveille
    given = json["merveille"]["key"]
    ask :merveille
    assert_equal given, json["merveille"]["key"]
    assert_equal [ given ], @player.merveilles.pluck(:kind)
  end

  test "getting off at the other end, at any time" do
    ask :arrival
    target = pali_map("egouts-chanterelle")
    assert_equal pali_space_map_path(@space, target), json["url"]
    assert_equal [ target.id, 12.0, 8.0, nil ], [ @player.reload.map_id, @player.x, @player.z, @player.ride ]
    get json["url"]
    assert_response :success
  end
end
