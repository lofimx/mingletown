module Kenneytiny
  class CharactersController < BaseController
    def new
      @characters = Character::ALL
      @selected = player.character # nil for first-time players: they pick explicitly
      @back = safe_back_path(params[:back])
      @coins = player.coins
      @weapons = player.weapons.map { Framework::Weapons.get(it) }
    end

    def create
      if Character.valid?(params[:character]) && player.update(character: params[:character])
        redirect_to safe_back_path(params[:back]) || kenneytiny_root_path
      else
        redirect_to new_kenneytiny_character_path(back: safe_back_path(params[:back])), alert: "Pick one of the characters."
      end
    end
  end
end
