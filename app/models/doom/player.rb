module Doom
  # A name's Doom profile (see Framework::PlayerRecord).
  class Player < ApplicationRecord
    include Framework::PlayerRecord

    # Newcomers aren't asked to pick before they're in (plans/2026-12-22-1-simpler-onboarding.md).
    def choose_random_character! = character_chosen? || update!(character: Character.random)

    # Everyone with a claimed name has a foam dart blaster (fights are opt-in).
    def arm! = weapons.include?(Weapons::FOAM) || give(Weapons::FOAM)
  end
end
