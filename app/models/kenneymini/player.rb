module Kenneymini
  # A name's Kenney Mini profile (see Framework::PlayerRecord).
  class Player < ApplicationRecord
    include Framework::PlayerRecord

    # Newcomers aren't asked to pick before they're in (plans/2026-12-22-1-simpler-onboarding.md).
    def choose_random_character! = character_chosen? || update!(character: Character.random)
  end
end
