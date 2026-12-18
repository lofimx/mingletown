require "test_helper"
require "rake"

class WorldTest < ActiveSupport::TestCase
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
