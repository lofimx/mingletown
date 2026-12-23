module Doom
  # Creates a Doom space from a SpaceTemplate (see Framework::SpaceBuilder),
  # then gives it office.wad, which its maps are drawn from.
  module SpaceBuilder
    def self.create(**)
      space = Framework::SpaceBuilder.create(Doom, **)
      return space unless space.persisted?

      Space.transaction do
        wad = Wad.office(space).tap(&:save!)
        space.maps.each { it.update!(map_data: it.map_data.merge("wad_id" => wad.id)) }
      end
      space
    end
  end
end
