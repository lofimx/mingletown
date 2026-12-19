module Kenneymini
  # Your "Up for a fight" switch in Kenney Mini (Framework::CombatSwitch), on the
  # Settings page. Claimed names only; once on, it stays on for 24 hours.
  class CombatController < BaseController
    def update
      return redirect_to(settings_path(anchor: "km-combat"), alert: "Set a password for your name to join fights.") unless current_user

      on = params[:on] == "1"
      problem = player.switch_combat(on)
      message = problem ? { alert: problem } : { notice: on ? "You're up for a fight in Kenney Mini." : "You're out of fights in Kenney Mini." }
      redirect_to settings_path(anchor: "km-combat"), **message
    end
  end
end
