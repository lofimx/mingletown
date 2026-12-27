require "test_helper"

class Pali::GiftActionsTest < ActionCable::Channel::TestCase
  include ActiveJob::TestHelper

  tests Pali::MapChannel

  setup do
    @name = username("Rae")
    Presence.claim(@name, token: "t1")
    @player = Pali::Player.for(@name)
    @player.update!(character: "leaf")
    stub_connection username: @name, presence_token: "t1"
    map = pali_map("lapin-perdu-place")
    @home = map.map_data["objects"].find { it["npc"] == "ga_eglantine" }.slice("x", "z")
    @player.enter(map, at: { "x" => @home["x"], "z" => @home["z"] + 1 })
    @at = { "x" => @home["x"].to_f, "z" => @home["z"] + 1.0, "facing" => 0.0 }
    subscribe map_id: map.id
  end

  def last(type) = transmissions.reverse.find { it["type"] == type }

  def give(item) = perform(:give, **@home.symbolize_keys, item:, at: @at)

  test "the mint, handed to Églantine, makes the tea, even when no model answers" do
    @player.keep("menthe")
    give "menthe"
    assert_equal "Voici de la menthe !", last("said")["utterance"]["text"]
    assert_nil last("gave"), "it changes hands once she's answered"
    perform_enqueued_jobs
    assert_equal [ "the" ], @player.reload.bag
  end

  test "an apple is a present, given or said" do
    @player.keep("pomme")
    give "pomme"
    assert_equal [ "ga_eglantine", "pomme" ], [ last("gave")["npc"], last("gave")["item"]["key"] ]
    assert_empty @player.reload.bag
    perform_enqueued_jobs

    @player.keep("banane")
    perform :say, **@home.symbolize_keys, language: "fr", text: "Tiens, une banane !", at: @at
    assert_equal "banane", last("gave")["item"]["key"]
    assert_empty @player.reload.bag
  end

  test "not what you haven't got, nor while she's still answering" do
    assert_no_difference(-> { Pali::Utterance.count }) { give "pomme" }
    %w[ pomme menthe ].each { @player.keep(it) }
    give "menthe"
    give "pomme"
    assert last("npc_busy")
    assert_includes @player.reload.bag, "pomme"
  end
end
