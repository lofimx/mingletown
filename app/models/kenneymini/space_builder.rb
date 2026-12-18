module Kenneymini
  # Creates a Kenney Mini space from a SpaceTemplate (see Framework::SpaceBuilder).
  module SpaceBuilder
    def self.create(**) = Framework::SpaceBuilder.create(Kenneymini, **)
  end
end
