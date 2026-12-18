namespace :mingletown do
  desc "Grant admin to a claimed name: bin/rails mingletown:admin[name]"
  task :admin, [ :name ] => :environment do |_, args|
    user = User.claimed(args.fetch(:name))
    abort "No claimed name '#{args[:name]}'. Log in as that name and set a password first." unless user
    user.update!(admin: true)
    puts "#{user.username} is now an admin."
  end

  desc "Create each world's own space and maps if missing (idempotent; run on every deploy): bin/rails mingletown:seed"
  task seed: :environment do
    World.seed_all
  end
end
