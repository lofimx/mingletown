require "test_helper"

class Pali::CastleTest < ActiveSupport::TestCase
  setup { @player = someone("Rae") }

  def someone(name) = Pali::Player.for(username(name)).tap { it.update!(character: "leaf") }

  def done(player, *quests) = quests.each { Pali::QuestState.create!(player:, quest: it, step: 1, done_at: Time.current) }

  def win(player)
    done(player, *Pali::Castle::QUESTS)
    Pali::Castle.crown(player)
  end

  test "it's explored once every room has been seen, in any order; the secret cave isn't one of them" do
    rooms = Pali::Castle::ROOMS.shuffle
    rooms.drop(1).each { assert_nil Pali::Castle.visited(@player, pali_map(it)) }
    assert_nil Pali::Castle.visited(@player, pali_map("chateau-grotte"))
    outcome = Pali::Castle.visited(@player, pali_map(rooms.first))
    assert_equal [ "ga_visite", true ], [ outcome.quest, outcome.done ]
    assert_nil Pali::Castle.visited(@player, pali_map(rooms.first)), "only once"
  end

  test "seeing somebody else's castle isn't exploring yours" do
    @player.update!(host_key: someone("Ola").username_key)
    Pali::Castle::ROOMS.each { assert_nil Pali::Castle.visited(@player, pali_map(it)) }
    assert_empty Pali::Castle.of(@player).rooms
  end

  test "it's won by the three great quests, and only then, and once" do
    done @player, *Pali::Castle::QUESTS.first(2)
    assert_nil Pali::Castle.crown(@player)
    done @player, Pali::Castle::QUESTS.last
    outcome = Pali::Castle.crown(@player)
    assert_equal "ga_chatelain", outcome.quest
    assert Pali::Castle.of(@player).won?
    assert @player.reload.carries?("cle-chateau")
    assert_nil Pali::Castle.crown(@player)
  end

  test "the doors: your own castle, and those of whoever has won theirs and is here" do
    grounds = pali_map("chateau")
    winner, hopeful, away = %w[ Ola Kim Jo ].map { someone(it) }
    [ winner, away ].each { win(it) }
    [ winner, hopeful, @player ].each do |player|
      player.enter(grounds)
      Presence.claim(username(player.username), token: "t")
      Presence.locate(username(player.username), "t", world: "pali", location: grounds.location)
    end
    assert_equal [ @player, winner ], Pali::Castle.doors(@player, grounds)
    assert_equal [ hopeful, winner ], Pali::Castle.doors(hopeful, grounds)
    assert_equal [ winner ], Pali::Castle.doors(winner, grounds), "an unwon castle can't be shared"
  end

  test "each castle has moves and chat of its own, on the same map" do
    room = pali_map("chateau-cuisine")
    mine, hers = [ @player, someone("Ola") ].map { pali_map("chateau-cuisine").hosted_by(it) }
    assert_equal 3, [ room, mine, hers ].map(&:stream).uniq.size
    assert_equal 3, [ room, mine, hers ].map(&:location).uniq.size
    assert_equal mine.chat_id, Framework::ChatRoom.parse("map:#{mine.chat_id}").id
    grounds = pali_map("chateau")
    assert_equal grounds.stream, pali_map("chateau").hosted_by(@player).stream, "the grounds are everybody's"
  end

  test "leaving the castle, you're no longer anybody's guest" do
    @player.enter(pali_map("chateau-bottes"))
    @player.update!(host_key: someone("Ola").username_key)
    assert_not @player.at_home?
    @player.enter(pali_map("chateau-livres"))
    assert_not @player.reload.at_home?
    @player.enter(pali_map("chateau"))
    assert @player.reload.at_home?
  end
end
