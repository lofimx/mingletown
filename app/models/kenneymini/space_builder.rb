module Kenneymini
  # Creates a space from a template, with +creator+ (a claimed User) as its
  # first moderator. Returns the space; check #persisted? and #errors.
  module SpaceBuilder
    def self.create(creator:, template:, name:, slug:, visibility:, access: "members", password: nil)
      space = Space.new(name: name, slug: slug.to_s.strip.downcase, visibility: visibility, access: access.presence || "members",
        created_by: creator.username, created_by_key: creator.username_key)
      space.password = password if password.present?
      spec = SpaceTemplate.find(template)
      space.errors.add(:base, "Choose a template.") unless spec
      space.errors.add(:base, "You already have #{Space::MAX_PER_CREATOR} spaces. Delete one to make another.") unless Space.can_create?(Username.new(creator.username))
      return space if space.errors.any? || !space.valid?

      Space.transaction do
        space.save!
        maps = spec.maps.map { space.maps.create!(slug: it.slug, name: it.name, video_mode: it.video_mode, capacity: it.capacity, map_data: it.map_data) }
        space.update!(home_map: maps.first)
        space.roles.create!(username: creator.username, username_key: creator.username_key, role: "moderator")
      end
      space
    end
  end
end
