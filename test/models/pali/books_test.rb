require "test_helper"

class Pali::BooksTest < ActiveSupport::TestCase
  test "five books, long out of copyright, each a quest that gives it and a magic word" do
    assert_equal %w[ alibaba belle chene fees gland ], Pali::Books.all.map(&:id).sort
    Pali::Books.all.each do |book|
      step = Pali::Quest.fetch("ga_livre_#{book.id}").steps.sole
      assert_equal [ "book", book.item ], [ step.action, step.gives ]
      assert step.also.map { Pali::Catalogue.item(it) }.sole.spell, book.id
      assert_operator book.source[/\b1[5-8]\d\d\b/].to_i, :>, 1500, book.id
    end
    assert_equal 5, Pali::Books.all.map(&:colour).uniq.size
  end

  test "a page is a few words, with its English and a picture whose models all exist" do
    Pali::Books.all.flat_map(&:pages).each do |page|
      assert_operator page.text.length, :<=, 60, page.text
      assert page.english.present?
      assert_not_empty page.scene, page.text
      page.scene.each { assert Pali::Catalogue::ASSETS.join("#{it[:model]}.glb").file?, "#{page.text}: #{it[:model]}" }
    end
  end

  test "reading is very easily pleased, but not by nothing" do
    page = Pali::Books.find("chene").pages.first # Le chêne est un grand arbre.
    [ "Le chêne est un grand arbre", "le chien est un grand arbre", "chêne grand arbre", "le chaîne et un gros arbre" ].each { assert page.read?(it), it }
    [ "", nil, "bonjour", "je ne sais pas" ].each { assert_not page.read?(it), it.inspect }
    assert page.read?("le chene est un grand arbre", typed: true)
    assert_not page.read?("le", typed: true)
  end

  test "pages turn one at a time, are kept, and the end can be reached again" do
    player = Pali::Player.for(username("Rae"))
    book = Pali::Books.find("chene")
    assert_not Pali::BookReading.turn(player, book, 3), "no jumping ahead"
    (0..6).each { assert_not Pali::BookReading.turn(player, book, it) }
    assert_equal 7, Pali::BookReading.shelf(player).find { it[:id] == "chene" }[:at]
    assert Pali::BookReading.turn(player, book, 7)
    assert_equal [ 0, true ], Pali::BookReading.shelf(player).find { it[:id] == "chene" }.values_at(:at, :owned)
  end
end
