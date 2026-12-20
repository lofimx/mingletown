# Data only (plans/2026-12-19-5-shop-connection-reach.md): the base towns'
# new maps (Kenney Tiny's Shop and Cottage, Kenney Mini's Shop), and the
# doors into them on the Town Square and Plaza that already exist. Seeds
# create missing maps but never touch existing ones, so the doors are added
# here, once: a door a moderator later removes stays removed.
class AddShops < ActiveRecord::Migration[8.1]
  def up
    open_doors(Kenneytiny, "town-square") { Kenneytiny::SeedMap.with_house_doors(it) }
    open_doors(Kenneymini, "plaza") { Kenneymini::SeedMap.with_shop_tent(it) }
  end

  def down
    # The maps and doors stay: moderators may have edited them since.
  end

  private

  def open_doors(world, slug)
    town = world::Space.find_by(town: true) or return
    world::SeedMap.seed!
    map = town.maps.find_by(slug: slug)
    map.update_columns(map_data: yield(map.map_data)) if map && !map.deleted?
  end
end
