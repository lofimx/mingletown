module Doom
  # Your "Up for a fight" switch in Doom (Framework::CombatSwitch), on the
  # Settings page. Claimed names only; once on, it stays on for 24 hours.
  class CombatController < BaseController
    def update
      return redirect_to(settings_path(anchor: "dm-combat"), alert: "Set a password for your name to join fights.") unless current_user

      on = params[:on] == "1"
      problem = player.switch_combat(on)
      message = problem ? { alert: problem } : { notice: on ? "You're up for a fight in Doom." : "You're out of fights in Doom." }
      redirect_to settings_path(anchor: "dm-combat"), **message
    end
  end
end
