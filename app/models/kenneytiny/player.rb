module Kenneytiny
  # A name's Kenney Tiny profile (see Framework::PlayerRecord): separate from
  # other worlds', since each world has its own characters.
  class Player < ApplicationRecord
    include Framework::PlayerRecord
  end
end
