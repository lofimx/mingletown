namespace :pali do
  desc "Overwrite the Pali world's maps with the current seed layout (asks first; CONFIRM=yes skips the question): bin/rails pali:reseed"
  task reseed: :environment do
    maps = Pali::SeedMap::MAPS.keys.join(", ")
    puts <<~WARNING
      This replaces the layout of every Pali seed map (#{maps}) in the
      #{Rails.env} database with the one Pali::SeedMap draws now: its ground,
      objects, people, signs and portals. Any change made to those maps since
      they were seeded is lost. Use it after changing seed_map.rb, as
      bin/rails mingletown:seed only creates maps that are missing.
      Players, names, conversations and learning progress are untouched.
    WARNING
    unless ENV["CONFIRM"] == "yes"
      print "Overwrite them? [y/N] "
      abort "Nothing changed." unless $stdin.gets.to_s.strip.downcase.start_with?("y")
    end
    puts "Reseeded: #{Pali::SeedMap.reseed!.join(', ')}."
  end
end
