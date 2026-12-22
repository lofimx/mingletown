# Data only (plans/2026-12-21-2-shopkeepers.md): the base towns' shops get a
# shopkeeper behind a counter (Kenney Tiny's blacksmith, Kenney Mini's
# employee) in place of the anvil and cash register, and Kenney Tiny's
# Shop and Cottage get real barrels in place of mine track. SeedMap.refit
# leaves a map a moderator rebuilt alone.
class RefitShops < ActiveRecord::Migration[8.1]
  def up
    refit(Kenneytiny, %w[ shop cottage ])
    refit(Kenneymini, %w[ shop ])
  end

  def down
    # The maps stay: moderators may have edited them since.
  end

  private

  def refit(world, slugs)
    town = world::Space.find_by(town: true) or return
    town.maps.where(slug: slugs).find_each do |map|
      next if map.deleted?

      refitted = world::SeedMap.refit(map.slug, map.map_data)
      map.update_columns(map_data: refitted) unless refitted == map.map_data
    end
  end
end
