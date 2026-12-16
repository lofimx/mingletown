# The worlds Mingle Town offers. Mingle Town only knows their metadata, entry
# path and (optionally) a partial for their section of the Settings page, the
# page for creating a space there, an admin page, and what to do when a browser
# session ends (logging out); each world owns its own routes, tables and frontend.
World = Data.define(:slug, :name, :tagline, :path, :settings_partial, :new_space_path, :admin_path, :session_end) do
  def self.all
    [
      new(slug: "kenneymini", name: "Kenney Mini",
          tagline: "A tiny 3D town built from Kenney's Mini packs. Walk around and say hi.",
          path: "/kenneymini", settings_partial: "kenneymini/settings/section",
          new_space_path: "/kenneymini/spaces/new", admin_path: "/kenneymini/admin/spaces",
          # Unclaimed names' memberships last only as long as the browser session.
          session_end: ->(presence_token) { Kenneymini::SpaceRole.expire_session!(presence_token) })
    ]
  end

  def self.find(slug) = all.find { |w| w.slug == slug }

  def self.session_ended(presence_token) = all.each { it.session_end&.call(presence_token) }
end
