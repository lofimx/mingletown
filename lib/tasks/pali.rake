namespace :pali do
  desc "Overwrite the Pali world's maps with the current seed layout (asks first; CONFIRM=yes skips the question): bin/rails pali:reseed"
  task reseed: :environment do
    maps = Pali::SeedMap::MAPS.keys.join(", ")
    puts <<~WARNING
      This replaces the layout of every Pali seed map (#{maps}) in the
      #{Rails.env} database with the one Pali::SeedMap draws now: its name, ground,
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

  desc "What this server's cloud calls used in a month, by user, service and model: bin/rails pali:usage[2026-12] (this month by default)"
  task :usage, [ :month ] => :environment do |_, args|
    month = args.month ? Date.strptime(args.month, "%Y-%m") : Pali::CloudUsage.month
    report = Pali::CloudUsage::Report.new(Pali::CloudUsage.in_month(month))
    puts "Pali cloud usage, #{month.strftime('%B %Y')} (UTC), #{Rails.env}"
    { "User" => report.by_user, "Service" => report.by_service, "Model" => report.by_model, "" => [ report.total ] }.each do |title, lines|
      puts "", format("%-36s %10s %8s %7s %12s %12s", title, "cost", "calls", "failed", "tokens in", "tokens out")
      lines.each { puts format("%-36s %10.4f %8d %7d %12d %12d", it.name, it.cost, it.calls, it.failures, it.prompt_tokens, it.completion_tokens) }
    end
  end

  desc "Try recognisers again on what players said (Pali::Backtest): bin/rails pali:backtest LANGUAGE=fr ENGINES=stt:a,stt:b LIMIT=50 (costs money; the engine in use by default)"
  task backtest: :environment do
    language = Pali::Language.fetch(ENV.fetch("LANGUAGE", "fr"))
    recordings = Pali::Recording.referenced.where(language: language.code).order(id: :desc).limit(ENV.fetch("LIMIT", 50).to_i).to_a
    abort "No recordings in #{language.name} with a reference yet: write some down at /pali/admin/recordings." if recordings.empty?

    client = Pali::OpenRouter.configured(timeout: 60, account: Pali::CloudUsage::Account.new(service: "lab")) or abort "OpenRouter isn't configured."
    engines = ENV["ENGINES"]&.split(",") || [ Pali::Speech::Config.current.defaults.dig("asr", language.code, "engine") ]
    backtest = Pali::Backtest.new(listening: Pali::Listening.new(client:))
    backtest.run(recordings, engines:)
    puts "#{recordings.size} recordings in #{language.name}, #{recordings.count { it.truth.present? }} written down by a person (the rest: what they were asked to say)."
    puts format("%-55s %-6s %6s %8s %8s", "engine", "sent", "clips", "right", "errors")
    Pali::Backtest.report(recordings).each { puts format("%-55s %-6s %6d %7d%% %7d%%", *it.key.split("|"), it.clips, it.right * 100, it.errors * 100) }
  end

  desc "Where the storyboard (doc/storyboard.md) and the game disagree: bin/rails pali:storyboard"
  task storyboard: :environment do
    differences = Pali::Storyboard.current.differences
    puts differences.presence || "The storyboard and the game agree."
    exit 1 if differences.any?
  end
end
