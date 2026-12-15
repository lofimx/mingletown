module Kenneymini
  class CharactersController < BaseController
    def new
      @characters = Character::ALL
      @selected = player.character # nil for first-time players: they pick explicitly
    end

    def create
      # Player allows a nil character (not chosen yet), so reject a blank pick
      # here rather than saving nil and bouncing back to this page silently.
      if Character.valid?(params[:character]) && player.update(character: params[:character])
        redirect_to kenneymini_root_path
      else
        redirect_to new_kenneymini_character_path, alert: "Pick one of the characters."
      end
    end
  end
end
