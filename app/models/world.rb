# The worlds Mingle Town offers. Mingle Town only knows their metadata, entry
# path and (optionally) a partial for their section of the Settings page, the
# page for creating a space there, an admin page, what to do when a browser
# session ends (logging out), how to seed the world's own space and maps
# (idempotent; run on every deploy by bin/rails mingletown:seed), and
# optionally where a name lands after logging in (+landing+: a path, or nil;
# the first world that has one decides). Each world owns its own routes,
# tables and frontend.
World = Data.define(:slug, :name, :tagline, :path, :settings_partial, :new_space_path, :admin_path, :session_end, :seed, :landing) do
  def self.all
    [
      new(slug: "kenneymini", name: "Kenney Mini",
          tagline: "A tiny 3D town built from Kenney's Mini packs. Walk around and say hi.",
          path: "/kenneymini", settings_partial: "kenneymini/settings/section",
          new_space_path: "/kenneymini/spaces/new", admin_path: "/kenneymini/admin/spaces",
          # Unclaimed names' memberships last only as long as the browser session.
          session_end: ->(presence_token) { Kenneymini::SpaceRole.expire_session!(presence_token) },
          seed: -> { Kenneymini::SeedMap.seed! },
          # New names start in the town's Welcome room; others go back to their last space.
          landing: ->(username) { Kenneymini::Landing.path_for(username) }),
      new(slug: "kenneytiny", name: "Kenney Tiny",
          tagline: "A pixel-art town (and its dungeon) built from Kenney's Tiny packs. Walk around and say hi.",
          path: "/kenneytiny", settings_partial: "kenneytiny/settings/section",
          new_space_path: "/kenneytiny/spaces/new", admin_path: "/kenneytiny/admin/spaces",
          session_end: ->(presence_token) { Kenneytiny::SpaceRole.expire_session!(presence_token) },
          seed: -> { Kenneytiny::SeedMap.seed! }, landing: nil),
      new(slug: "doom", name: "Doom",
          tagline: "An office you walk through in first person, drawn like Doom. Bring your own WADs.",
          path: "/doom", settings_partial: "doom/settings/section",
          new_space_path: "/doom/spaces/new", admin_path: "/doom/admin/spaces",
          session_end: ->(presence_token) { Doom::SpaceRole.expire_session!(presence_token) },
          seed: -> { Doom::SeedMap.seed! }, landing: nil),
      new(slug: "pali", name: "Pali",
          tagline: "Learn Pali (and Sanskrit and Hindi) by living it: a village and a monastery in the time of the Buddha, and a meditation centre today.",
          path: "/pali", settings_partial: "pali/settings/section", new_space_path: nil, admin_path: nil,
          session_end: ->(presence_token) { Pali::SpaceRole.expire_session!(presence_token) },
          seed: -> { Pali::SeedMap.seed! }, landing: nil)
    ]
  end

  def self.find(slug) = all.find { |w| w.slug == slug }

  WORLDS_PATH = "/worlds"

  # Where +username+ goes after logging in (or visiting / logged in): the
  # first world's landing that has one, else the world list.
  def self.landing_for(username) = all.lazy.filter_map { it.landing&.call(username) }.first || WORLDS_PATH

  def self.session_ended(presence_token) = all.each { it.session_end&.call(presence_token) }

  # Creates every world's own space and maps if missing; never touches existing ones.
  def self.seed_all = all.each { it.seed&.call }
end
