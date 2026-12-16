namespace :kenneymini do
  desc "Make a claimed name a World moderator (moderates every Kenney Mini space): bin/rails kenneymini:moderator[name]"
  task :moderator, [ :name ] => :environment do |_, args|
    user = User.claimed(args.fetch(:name))
    abort "No claimed name '#{args[:name]}'. Log in as that name and set a password first." unless user
    Kenneymini::Moderator.grant!(user)
    puts "#{user.username} is now a Kenney Mini World moderator."
  end

  desc "Stop a name being a Kenney Mini World moderator: bin/rails kenneymini:unmoderator[name]"
  task :unmoderator, [ :name ] => :environment do |_, args|
    user = User.claimed(args.fetch(:name))
    abort "No claimed name '#{args[:name]}'." unless user
    Kenneymini::Moderator.revoke!(user)
    puts "#{user.username} is no longer a Kenney Mini World moderator."
  end
end
