# What somebody makes to wear at the castle's sewing table, from how they
# describe it in French ("un chapeau violet avec des étoiles"). Pure: it knows
# these words and no others, so what other players see is always one of our
# own pieces in one of our own colours, never anybody's free text. Heard
# speech is forgiven a letter or so in a long word.
class Pali::Outfit
  PIECES = { # what it is => where it's worn, and its words
    "chapeau" => [ "head", %w[ chapeau chapeaux ] ],
    "fleurs" => [ "head", %w[ couronne fleur fleurs ] ],
    "couronne-or" => [ "head", %w[ diademe ] ],
    "cape" => [ "back", %w[ cape capes manteau manteaux ] ],
    "ailes" => [ "back", %w[ aile ailes chauve-souris ] ]
  }.freeze

  COLOURS = {
    "violet" => %w[ violet violette violets violettes mauve ], "vert" => %w[ vert verte verts vertes ], "rouge" => %w[ rouge rouges ],
    "bleu" => %w[ bleu bleue bleus bleues ], "jaune" => %w[ jaune jaunes ], "rose" => %w[ rose roses ], "orange" => %w[ orange oranges ],
    "noir" => %w[ noir noire noirs noires ], "blanc" => %w[ blanc blanche blancs blanches ], "or" => %w[ dore doree dores dorees ]
  }.freeze

  SPARKLES = { "etoiles" => %w[ etoile etoiles ], "lunes" => %w[ lune lunes ], "paillettes" => %w[ paillette paillettes brillant brillante ] }.freeze
  DEFAULTS = { "chapeau" => "violet", "fleurs" => "rose", "couronne-or" => "or", "cape" => "violet", "ailes" => "noir" }.freeze
  NOTHING = %w[ rien ].freeze # "rien": take it all off

  class << self
    # What +text+ describes, as { "head" => {piece, colour, sparkle}, "back" => … }; {} for "rien"; nil if it names nothing to wear.
    def described(text)
      words = Pali::Spells.plain(text.to_s.first(200)).split
      found = words.each_with_index.filter_map { |word, i| (piece = named(PIECES.transform_values(&:last), word)) && [ piece, i ] }.uniq(&:first)
      return (words & NOTHING).any? ? {} : nil if found.empty?

      # Each piece has the words after it, up to the next piece: "un chapeau vert et une cape rouge".
      found.each_with_index.each_with_object({}) do |((piece, at), i), worn|
        rest = words[(at + 1)...(found[i + 1]&.last || words.size)]
        place = PIECES.fetch(piece).first
        worn[place] ||= { "piece" => piece, "colour" => first(COLOURS, rest) || DEFAULTS.fetch(piece), "sparkle" => first(SPARKLES, rest) }.compact
      end
    end

    # +outfit+ as it was stored, if it's still something we have.
    def valid(outfit)
      return unless outfit.is_a?(Hash)

      outfit.slice("head", "back").select { |place, worn| PIECES[worn["piece"]]&.first == place && COLOURS.key?(worn["colour"]) }.presence
    end

    private

    def first(kinds, words) = words.lazy.filter_map { named(kinds, it) }.first

    # Which of +kinds+ +word+ says: exactly, or nearly for a long word.
    def named(kinds, word)
      kinds.find { |_, names| names.include?(word) }&.first ||
        (word.length >= 5 && kinds.find { |_, names| names.any? { it.length >= 5 && DidYouMean::Levenshtein.distance(it, word) <= 1 } }&.first) || nil
    end
  end
end
