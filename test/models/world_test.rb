require "test_helper"
require "rake"

class WorldTest < ActiveSupport::TestCase
  test "a name lands in the world it last played, whichever that is" do
    town
    rae = username("Rae")
    maps = [ Kenneymini, Kenneytiny, Doom, Pali ].to_h do |world|
      world::SeedMap.seed!
      [ world, world::Space.town.home_map ]
    end
    { Pali => "/pali", Doom => "/doom", Kenneytiny => "/kenneytiny", Kenneymini => "/kenneymini/spaces/town" }.each_with_index do |(world, path), i|
      travel_to(i.hours.from_now) { world::Player.for(rae).enter(maps[world]) }
      assert_equal path, World.landing_for(rae)
    end
    travel_to(1.day.from_now) { Pali::Player.for(rae).enter(maps[Pali]) } # back where they were already
    assert_equal "/pali", World.landing_for(rae)
  end

  test "only looking at a world isn't playing it" do
    town
    Doom::Player.for(username("Rae"))
    assert_equal "/kenneymini/spaces/town/maps/welcome", World.landing_for(username("Rae"))
  end

  test "seed_all seeds every world, and running it again changes nothing" do
    World.all.each { |world| world.seed&.call }
    counts = -> { World.all.map { |w| w.slug.camelize.constantize::Map.count } }
    before = counts.call
    World.seed_all
    assert_equal before, counts.call
    assert World.all.all? { |w| w.slug.camelize.constantize::Space.town.home_map }
  end

  test "the deploy runs mingletown:seed (bin/docker-entrypoint), which seeds every world" do
    assert_match "db:prepare mingletown:seed", Rails.root.join("bin/docker-entrypoint").read
    Rails.application.load_tasks unless Rake::Task.task_defined?("mingletown:seed")
    Kenneytiny::Space.find_each(&:destroy!)
    Kenneytiny::Map.delete_all
    Rake::Task["mingletown:seed"].reenable
    Rake::Task["mingletown:seed"].invoke
    assert_equal "Kenney Tiny Town", Kenneytiny::Space.town.name
  end
end
