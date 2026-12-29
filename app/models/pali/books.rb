# The castle library's books (books.yml): French stories long out of
# copyright, retold here in simple French, to be read aloud a page at a time.
# Each is a quest of one step (ga_livre_<id>) that gives the book and its
# magic word. Pure, but for reading the file.
#
# Reading is meant to be encouraged, not marked: a page is read if what was
# said looks at all like it (ENOUGH), and the browser lets a reader go on
# anyway after two tries.
module Pali::Books
  FILE = Rails.root.join("app/models/pali/books.yml")
  ENOUGH = 0.35
  ENOUGH_TYPED = 0.6

  # +scene+: what's in the picture, [{model, x, z, y, scale, turn}].
  Page = Data.define(:text, :english, :scene) do
    def as_wire = to_h

    def read?(said, typed: false)
      said = said.to_s.first(400)
      [ Pali::Recital.accuracy(text, said), Pali::Reading.alike(text, said) ].max >= (typed ? ENOUGH_TYPED : ENOUGH)
    end
  end

  Book = Data.define(:id, :title, :author, :source, :colour, :pages) do
    def item = "livre-#{id}"

    def as_wire(at: 0, owned: false) = { id:, title:, author:, colour:, at:, owned:, pages: pages.map(&:as_wire) }
  end

  module_function

  def all
    @all ||= YAML.load_file(FILE, symbolize_names: true).map do |id, data|
      pages = data.fetch(:pages).map { |page| Page.new(text: page.fetch(:text), english: page.fetch(:english), scene: page.fetch(:scene).map { placed(it) }.freeze) }
      Book.new(id: id.to_s, title: data.fetch(:title), author: data.fetch(:author), source: data.fetch(:source), colour: data.fetch(:colour), pages: pages.freeze)
    end.freeze
  end

  def find(id) = all.find { it.id == id.to_s }

  # [ model, x, z, scale, turn, y ]: short to write.
  def placed((model, x, z, scale, turn, y)) = { model:, x: x || 0, z: z || 0, scale: scale || 1, turn: turn || 0, y: y || 0 }
end
