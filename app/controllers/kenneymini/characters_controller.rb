module Kenneymini
  class CharactersController < BaseController
    def new
      @characters = Character::ALL
    end

    def create
      if player.update(character: params[:character])
        redirect_to kenneymini_root_path
      else
        redirect_to new_kenneymini_character_path, alert: "Pick one of the characters."
      end
    end
  end
end
