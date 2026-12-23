# Data only (plans/2026-12-22-simpler-onboarding.md): Kenney Mini Town's
# Welcome room, where new names start, and the Plaza's door into it. Seeds
# create missing maps but never touch existing ones, so the door is added
# here, once: a door a moderator later removes stays removed.
class AddWelcomeRoom < ActiveRecord::Migration[8.1]
  def up
    town = Kenneymini::Space.find_by(town: true) or return
    Kenneymini::SeedMap.seed!
    plaza = town.maps.find_by(slug: "plaza")
    plaza.update_columns(map_data: Kenneymini::SeedMap.with_welcome_door(plaza.map_data)) if plaza && !plaza.deleted?
  end

  def down
    # The room and door stay: moderators may have edited them since.
  end
end
