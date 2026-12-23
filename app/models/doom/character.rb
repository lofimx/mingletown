module Doom
  # The characters: Freedoom's player sprite in eight colours (six for
  # players, two for staff; the palette has few clear hues)
  # (Translation). Green is the sprite as drawn. Shopkeepers and Robin at
  # reception use these colours too (Things). Each one's ramp is worked out
  # once, from freedoom.wad's palette, by script/doom/import_freedoom.rb, and
  # kept in translations.json for the client.
  module Character
    COLORS = {
      "green" => nil,
      "blue" => [ 50, 50, 255 ],
      "red" => [ 220, 40, 40 ],
      "white" => [ 230, 230, 230 ],
      "brown" => [ 255, 230, 40 ], # the palette's few yellows widen into browns
      "black" => [ 40, 40, 40 ],
      "orange" => [ 255, 150, 30 ],
      "purple" => [ 190, 70, 210 ]
    }.freeze

    ALL = COLORS.keys.freeze
    # People at counters, not players' characters.
    STAFF = %w[ orange purple ].freeze

    def self.valid?(id) = COLORS.key?(id)

    def self.label(id) = id.to_s.capitalize

    def self.random(random: Random) = (ALL - STAFF).sample(random:)

    # {character => {green index => index}}, as the import script saved them.
    def self.translations
      @translations ||= JSON.parse(File.read(Rails.root.join("app/models/doom/translations.json"))).transform_values { it.transform_keys(&:to_i) }.freeze
    end
  end
end
