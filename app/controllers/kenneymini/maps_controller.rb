module Kenneymini
  class MapsController < BaseController
    def show
      map = Map.find(params[:id])
      render json: { id: map.id, name: map.name, video_mode: map.video_mode, map_data: map.map_data }
    end
  end
end
