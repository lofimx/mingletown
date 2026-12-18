module Kenneytiny
  # Creates a Kenney Tiny space from a SpaceTemplate (see Framework::SpaceBuilder).
  module SpaceBuilder
    def self.create(**) = Framework::SpaceBuilder.create(Kenneytiny, **)
  end
end
