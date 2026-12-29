require "test_helper"

class Pali::CastleActionsTest < ActionCable::Channel::TestCase
  tests Pali::MapChannel

  setup do
    @name = username("Rae")
    Presence.claim(@name, token: "t1")
    @player = Pali::Player.for(@name)
    @player.update!(character: "leaf")
    stub_connection username: @name, presence_token: "t1"
  end

  def be_on(slug, x, z)
    @player.enter(pali_map(slug), at: { "x" => x, "z" => z })
    @at = { "x" => x.to_f, "z" => z.to_f, "facing" => 0.0 }
    subscribe map_id: pali_map(slug).id
  end

  def last(type) = transmissions.reverse.find { it["type"] == type }

  def quest(id) = transmissions.reverse.find { it["type"] == "quest" && it["quest"] == id }

  test "a lever lets the drawbridge down, and draws it up again, on either side, for you alone" do
    be_on "chateau", 13, 9
    perform :pull, x: 13, z: 8, at: @at
    assert_equal [ true, [ { "x" => 12, "z" => 6 }, { "x" => 12, "z" => 7 } ] ], last("bar").values_at("open", "cells")
    assert pali_map("chateau").lifted?("pont-levis", @player)
    assert_not pali_map("chateau").lifted?("pont-levis", Pali::Player.for(username("Ola")))
    perform :pull, x: 13, z: 5, at: @at.merge("z" => 4.0)
    assert_equal false, last("bar")["open"]
    assert_not pali_map("chateau").lifted?("pont-levis", @player)
  end

  test "not from too far away, nor while you're on it" do
    be_on "chateau", 5, 9
    perform :pull, x: 13, z: 8, at: @at
    assert last("out_of_reach")
    Pali::Deed.note(@player, pali_map("chateau"), 12, 6, "cleared")
    perform :pull, x: 13, z: 8, at: @at.merge("x" => 12.4, "z" => 7.4)
    assert_nil last("bar")
  end

  test "a zipline and the slide put you on the cushion of the room you choose" do
    be_on "chateau-chambre", 15, 11
    perform :glide, x: 15, z: 10, to: "chateau-toilettes", at: @at
    assert_equal({ "type" => "glide", "to" => "chateau-toilettes", "by" => "slide" }, last("glide"))
    assert_equal [ "chateau-toilettes", 11.0, 10.0 ], @player.reload.then { [ it.map.slug, it.x, it.z ] }
  end

  test "no zipline goes where it doesn't go" do
    be_on "chateau-bottes", 17, 9
    perform :glide, x: 18, z: 9, to: "chateau-grotte", at: @at
    assert_nil last("glide")
    perform :glide, x: 18, z: 9, to: "chateau-cuisine", at: @at
    assert_equal "zip", last("glide")["by"]
  end

  test "the secret passage: a book, three herbs, and a powder on the hollow wall" do
    be_on "chateau-livres", 12, 7
    perform :use, x: 12, z: 5, at: @at.merge("z" => 6.25) # from the top of the ladder
    assert @player.reload.carries?("grimoire")

    be_on "chateau-potions", 14, 10
    perform :mix, x: 14, z: 9, at: @at
    assert_equal %w[ lavande amour-en-cage fleur-sechee ], last("not_mixed")["missing"].map { it["key"] }
    %w[ lavande amour-en-cage fleur-sechee ].each { @player.keep(it) }
    perform :mix, x: 14, z: 9, at: @at
    assert @player.reload.carries?("poudre")
    assert_not @player.carries?("lavande")

    be_on "chateau-bottes", 5, 9
    perform :spread, x: 4, z: 9, at: @at
    assert_equal true, last("bar")["open"]
    assert quest("ga_passage")["done"]
    assert pali_map("chateau-bottes").opens?(pali_map("chateau-grotte"), @player.reload)
  end

  test "without the powder the wall only sounds hollow, and the way isn't on the menu" do
    be_on "chateau-bottes", 5, 9
    perform :spread, x: 4, z: 9, at: @at
    assert last("hollow")
    assert_not_includes pali_map("chateau-bottes").portals_for(@player).map { it["to"] }, "chateau-grotte"
  end

  test "reading a book to its end, page by page, gives it to you, and its magic word" do
    be_on "chateau-livres", 9, 10
    perform :shelf
    assert_equal 5, last("shelf")["books"].size
    pages = Pali::Books.find("chene").pages
    perform :read_page, book: "chene", page: 0, text: "bonjour", at: @at
    assert_equal false, last("page")["read"]
    pages.each_with_index { |page, i| perform :read_page, book: "chene", page: i, at: @at, **(i.odd? ? { given_up: true } : { text: page.text }) }
    assert_equal [ true, true ], last("page").values_at("read", "ended")
    assert_equal %w[ livre-chene grand-vent ], quest("ga_livre_chene")["given"].map { it["key"] }
    assert @player.reload.carries_all?(%w[ livre-chene grand-vent ])
  end

  test "books are read in the armchair, and not from across the room" do
    be_on "chateau-livres", 16, 12
    perform :read_page, book: "chene", page: 0, given_up: true, at: @at
    assert_nil last("page")
  end

  test "the chest is only for looking at until the castle's yours; then it keeps things" do
    @player.keep("bretzel")
    be_on "chateau-chambre", 15, 6
    perform :stow, x: 15, z: 5, item: "bretzel", at: @at
    assert_equal [ [], false ], last("storage").values_at("items", "won")
    Pali::Castle.of(@player).update!(won_at: Time.current)
    perform :stow, x: 15, z: 5, item: "bretzel", at: @at
    assert_equal %w[ bretzel ], last("storage")["items"].map { it["key"] }
    perform :fetch, x: 15, z: 5, item: "bretzel", at: @at
    assert_empty last("storage")["items"]
    assert @player.reload.carries?("bretzel")
  end

  test "a guest sees what a friend has kept, and can't touch it" do
    friend = Pali::Player.for(username("Ola"))
    friend.keep("lavande")
    Pali::Castle.of(friend).update!(won_at: Time.current)
    Pali::StoredItem.put(friend, "coffre", "lavande")
    @player.enter(pali_map("chateau-chambre"), at: { "x" => 15, "z" => 6 })
    @player.update!(host_key: friend.username_key)
    @at = { "x" => 15.0, "z" => 6.0, "facing" => 0.0 }
    subscribe map_id: pali_map("chateau-chambre").id
    perform :fetch, x: 15, z: 5, item: "lavande", at: @at
    assert_equal [ %w[ lavande ], false ], last("storage").then { [ it["items"].map { |i| i["key"] }, it["own"] ] }
    assert_not @player.reload.carries?("lavande")
  end

  test "clothes are made at the sewing table, seen by everyone in the room, and kept" do
    be_on "chateau-bottes", 9, 10
    room = pali_map("chateau-bottes").hosted_by(@player)
    assert_broadcast_on(room.stream, { type: "dressed", username: "Rae", outfit: { head: { piece: "chapeau", colour: "vert" } } }) do
      perform :dress, text: "un chapeau vert", at: @at
    end
    perform :dress, text: "une cape rouge", at: @at
    assert_equal %w[ back head ], @player.reload.as_wire[:outfit].keys.sort
    perform :dress, text: "bonjour", at: @at
    assert last("not_dressed")
    perform :dress, text: "rien", at: @at
    assert_nil @player.reload.as_wire[:outfit]
  end

  test "the castle's door asks whose, when a friend with a castle is there too" do
    friend = Pali::Player.for(username("Ola"))
    Pali::Castle.of(friend).update!(won_at: Time.current)
    grounds = pali_map("chateau")
    friend.enter(grounds)
    Presence.claim(username("Ola"), token: "t2")
    Presence.locate(username("Ola"), "t2", world: "pali", location: grounds.location)
    be_on "chateau", 12, 9
    perform :knock
    assert_equal [ [ "rae", "Rae", true ], [ "ola", "Ola", false ] ], last("doors")["doors"].map { it.values_at("key", "name", "own") }
  end

  test "seeing the last of its rooms, you've explored it" do
    Pali::Castle.of(@player).update!(rooms: Pali::Castle::ROOMS - %w[ chateau-jardin ])
    be_on "chateau-jardin", 12, 15
    assert quest("ga_visite")["done"]
  end
end
