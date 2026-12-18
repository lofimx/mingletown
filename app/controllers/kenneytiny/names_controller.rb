module Kenneytiny
  # GET /kenneytiny/names?q=al: @name autocomplete over every known name, online or not.
  class NamesController < BaseController
    LIMIT = 8

    def index
      prefix = params[:q].to_s.downcase.gsub(/[^a-z0-9_-]/, "")
      online = Presence.fresh.where(world: WORLD).pluck(:username_key).to_set
      players = Player.where("username_key LIKE ?", "#{Player.sanitize_sql_like(prefix)}%")
        .where.not(username_key: current_username.key).order(:username_key).limit(LIMIT)
      render json: players.map { |p| { name: p.username, online: online.include?(p.username_key) } }
    end
  end
end
