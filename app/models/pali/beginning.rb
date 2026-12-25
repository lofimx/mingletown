# Where a player can begin in the Pali world, or begin again: in India the
# Village, in the time of the Buddha (the world's home); in the other
# countries their meditation centre's gate, today. Pure.
Pali::Beginning = Data.define(:region, :map_slug, :place, :era) do
  def self.all = Pali::Region.waking.map { of(it) }

  def self.of(region)
    if region.key == Pali::Region::DEFAULT
      new(region:, map_slug: Pali::SeedMap::HOME, place: "the Village", era: Pali::Era.fetch("ancient"))
    else
      new(region:, map_slug: region.centre, place: Pali::SeedMap::CENTRES.fetch(region.centre)[:name], era: Pali::Era.fetch("modern"))
    end
  end

  # The beginning in the region with +key+, or nil.
  def self.in(key) = all.find { it.region.key == key.to_s }

  # Those whose map is in +space+ (a space made before a country was added may lack it).
  def self.open_in(space)
    slugs = space.maps.live.where(slug: all.map(&:map_slug)).pluck(:slug)
    all.select { slugs.include?(it.map_slug) }
  end
end
