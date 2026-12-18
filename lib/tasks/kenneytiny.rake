namespace :kenneytiny do
  desc "Make a claimed name a World moderator (moderates every Kenney Tiny space): bin/rails kenneytiny:moderator[name]"
  task :moderator, [ :name ] => :environment do |_, args|
    user = User.claimed(args.fetch(:name))
    abort "No claimed name '#{args[:name]}'. Log in as that name and set a password first." unless user
    Kenneytiny::Moderator.grant!(user)
    puts "#{user.username} is now a Kenney Tiny World moderator."
  end

  desc "Stop a name being a Kenney Tiny World moderator: bin/rails kenneytiny:unmoderator[name]"
  task :unmoderator, [ :name ] => :environment do |_, args|
    user = User.claimed(args.fetch(:name))
    abort "No claimed name '#{args[:name]}'." unless user
    Kenneytiny::Moderator.revoke!(user)
    puts "#{user.username} is no longer a Kenney Tiny World moderator."
  end
end
