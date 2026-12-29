module Pali
  # What the map channel does for the witch's castle (Pali::Castle):
  #
  #   pull   {x, z, at}: a lever → bar {x, z, cells: [{x, z}], open}: what it
  #       lifts is out of the way, or back in it. Never onto whoever pulls it
  #   knock  {}: on the grounds, about to go in → doors {doors: [{key, name, own}]},
  #       the castles open to them (Castle.doors)
  #   glide  {x, z, to, at}: a zipline or a slide → glide {to, slide}: they're
  #       already there, and the page for it opens after the ride
  #   mix    {x, z, at}: at the mortar → quest {...}, or not_mixed {missing: [items]}
  #   spread {x, z, at}: powder at the hollow wall → bar and quest {...}, or hollow {}
  #   shelf  {} → shelf {books}: the library's (Pali::BookReading.shelf)
  #   read_page {book, page, text, typed, given_up, at}: a page of a book →
  #       page {book, page, read, ended}, and at the book's first end, quest {...}
  #   storage {x, z, at} → storage {place, items, own, won}
  #   stow, fetch {x, z, item, at} → storage {...}, with bag: the bag now
  #   dress  {text, at}: what they'd like to wear, in French → dressed {outfit},
  #       told to everyone here, or not_dressed {}
  module CastleActions
    def pull(data)
      return unless joined? && dreaming?

      arrive(data)
      lever = near("pulls", data) or return out_of_reach(data)
      name = lever["pulls"]
      cells = @map.bar_cells(name)
      return if cells.include?([ @player.x.round, @player.z.round ])

      lift(name, !@map.lifted?(name, @player))
    end

    def knock(_data = nil)
      return unless joined? && @map.slug == Castle::GROUNDS

      doors = Castle.doors(@player.reload, @map).map { { key: it.username_key, name: it.username, own: it == @player } }
      transmit({ type: "doors", doors: })
    end

    def glide(data)
      return unless joined? && dreaming?

      arrive(data)
      object = near("glide", data) or return out_of_reach(data)
      way = object["glide"].find { it["to"] == data["to"] } or return
      target = space.maps.live.find_by(slug: way["to"]) or return
      @player.enter(target, at: way["arrive"])
      transmit({ type: "glide", to: target.slug, by: Catalogue.model(object["model"]).use })
    end

    def mix(data)
      return unless joined?

      arrive(data)
      return out_of_reach(data) unless reachable(data)&.dig("kind") == "mix"

      outcome = Quests.new(@player.reload).act("mix") and return quest(outcome)
      step = Quest.fetch("ga_passage").steps.find { it.action == "mix" }
      missing = step.takes.reject { @player.carries?(it) }
      transmit({ type: "not_mixed", missing: missing.map { Catalogue.item(it).as_wire } })
    end

    def spread(data)
      return unless joined? && dreaming?

      arrive(data)
      return out_of_reach(data) unless reachable(data)&.dig("kind") == "spread"

      outcome = Quests.new(@player.reload).act("spread") or return transmit({ type: "hollow" })
      lift(near("bar", data)["bar"], true)
      quest(outcome)
    end

    def shelf(_data = nil)
      transmit({ type: "shelf", books: BookReading.shelf(@player) }) if joined? && @map.castle?
    end

    def read_page(data)
      return unless joined?

      arrive(data)
      return unless @player.near_use?("books")

      book = Books.find(data["book"]) or return
      number = Integer(data["page"], exception: false)
      page = book.pages[number] if number&.between?(0, book.pages.size - 1)
      return unless page

      read = data["given_up"] == true || page.read?(clean(data["text"]), typed: data["typed"] == true)
      ended = read && BookReading.turn(@player, book, number)
      transmit({ type: "page", book: book.id, page: number, read:, ended: })
      outcome = Quests.new(@player.reload).act("book", item: book.item) if ended
      quest(outcome) if outcome
    end

    def storage(data)
      arrive(data) if joined?
      place = cupboard(data) or return
      stored(place)
    end

    def stow(data) = move_item(data) { |place| StoredItem.put(@player, place, data["item"].to_s) }

    def fetch(data) = move_item(data) { |place| StoredItem.take(@player, place, data["item"].to_s) }

    def dress(data)
      return unless joined? && dreaming?

      arrive(data)
      return unless @player.near_use?("sew")

      described = Outfit.described(clean(data["text"])) or return transmit({ type: "not_dressed" })
      outfit = described.empty? ? {} : (@player.reload.outfit || {}).merge(described)
      @player.update!(outfit: outfit.presence)
      broadcast(type: "dressed", username: @player.username, outfit: @player.outfit || {})
    end

    private

    # On coming into a room of their own castle: it's been explored now, and the castle may have something to say.
    def settle_in
      outcome = Castle.visited(@player, @map)
      quest(outcome) if outcome
    end

    # The object at the cell in +data+ that has +field+, if they can reach it.
    def near(field, data)
      x, z = cell(data)
      fresh_map.object_with(field, x, z) if x && Framework::Reach.within?({ "x" => @player.x, "z" => @player.z }, x, z)
    end

    def lift(name, open)
      at = @map.bar_at(name)
      open ? Deed.note(@player, @map, at["x"], at["z"], "cleared") : Deed.on(@player, @map).where(x: at["x"], z: at["z"]).delete_all
      transmit({ type: "bar", x: at["x"], z: at["z"], cells: @map.bar_cells(name).map { |x, z| { x:, z: } }, open: })
    end

    # Which of the castle's cupboards is in reach at the cell in +data+.
    def cupboard(data)
      return unless joined? && reachable(data)&.dig("kind") == "store"

      StoredItem::PLACES.key(@map.slug)
    end

    # A guest may look, and only look; so may anyone whose castle isn't won yet.
    def move_item(data)
      arrive(data) if joined?
      place = cupboard(data) or return
      yield place if @player.reload.at_home? && Castle.of(@player).won?
      stored(place)
      journal
    end

    def stored(place)
      owner = @player.host
      transmit({ type: "storage", place:, items: StoredItem.wire(owner, place), own: @player.at_home?, won: Castle.of(owner).won?,
                 bag: @player.bag(@map.era).map { Catalogue.item(it) }.map { { **it.as_wire, storable: StoredItem.storable?(it) } } })
    end
  end
end
