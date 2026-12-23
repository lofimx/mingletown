namespace :doom do
  desc "Write public/doom/assets/office.wad (Doom::OfficeWad), the office's art and maps, from freedoom.wad's palette"
  task build: :environment do
    assets = Rails.root.join("public/doom/assets")
    palette = Doom::Palette.from_playpal(Doom::WadFile.parse(File.binread(assets.join("freedoom.wad"))).lump("PLAYPAL"))
    File.binwrite(assets.join("office.wad"), Doom::OfficeWad.build(palette))
    puts "office.wad: #{File.size(assets.join('office.wad')) / 1024} KB"
  end

  desc "Make a claimed name a World moderator (moderates every Doom space): bin/rails doom:moderator[name]"
  task :moderator, [ :name ] => :environment do |_, args|
    user = User.claimed(args.fetch(:name))
    abort "No claimed name '#{args[:name]}'. Log in as that name and set a password first." unless user
    Doom::Moderator.grant!(user)
    puts "#{user.username} is now a Doom World moderator."
  end

  desc "Stop a name being a Doom World moderator: bin/rails doom:unmoderator[name]"
  task :unmoderator, [ :name ] => :environment do |_, args|
    user = User.claimed(args.fetch(:name))
    abort "No claimed name '#{args[:name]}'." unless user
    Doom::Moderator.revoke!(user)
    puts "#{user.username} is no longer a Doom World moderator."
  end
end
