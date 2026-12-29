module Pali
  # How far a player is in one of the castle's books (Pali::Books): the page
  # they're on, and when they last came to its end. Finished ones can be read again.
  class BookReading < ApplicationRecord
    belongs_to :player

    validates :book, inclusion: { in: ->(_) { Books.all.map(&:id) } }

    # Every book as +player+ finds it on the shelf.
    def self.shelf(player)
      readings = where(player:).index_by(&:book)
      Books.all.map { |book| book.as_wire(at: readings[book.id]&.page || 0, owned: readings[book.id]&.finished_at.present?) }
    end

    # +page+ of +book+ is read: whether that was the last of it. Pages can't be jumped over.
    def self.turn(player, book, page)
      reading = create_or_find_by!(player:, book: book.id)
      reading.with_lock do
        next false unless page.between?(0, reading.page) && page < book.pages.size

        ended = page + 1 == book.pages.size
        reading.update!(page: ended ? 0 : [ page + 1, reading.page ].max, finished_at: ended ? Time.current : reading.finished_at)
        ended
      end
    end
  end
end
