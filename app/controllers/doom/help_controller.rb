module Doom
  # How to get about, how to make maps for Doom, and where its art comes from.
  class HelpController < BaseController
    def show
      @things = Things::ALL.values
    end
  end
end
