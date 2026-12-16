# The worlds Mingle Town offers. Mingle Town only knows their metadata, entry
# path and (optionally) a partial for their section of the Settings page; each
# world owns its own routes, tables and frontend.
World = Data.define(:slug, :name, :tagline, :path, :settings_partial) do
  def self.all
    [
      new(slug: "kenneymini", name: "Kenney Mini",
          tagline: "A tiny 3D town built from Kenney's Mini packs. Walk around and say hi.",
          path: "/kenneymini", settings_partial: "kenneymini/settings/section")
    ]
  end

  def self.find(slug) = all.find { |w| w.slug == slug }
end
