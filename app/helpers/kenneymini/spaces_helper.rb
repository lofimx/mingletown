module Kenneymini
  module SpacesHelper
    VISIBILITY_LABELS = { "public" => "Public", "unlisted" => "Unlisted", "private" => "Private" }.freeze

    # "Public", "Unlisted", "Private · members only", "Private · password".
    def km_space_visibility(space)
      label = VISIBILITY_LABELS.fetch(space.visibility)
      return label unless space.private?

      "#{label} · #{space.password_protected? ? 'password' : 'members only'}"
    end

    def km_role_badge(text) = tag.span(text, class: "km-badge")

    def km_people_online(count) = count.zero? ? "nobody online" : pluralize(count, "person", plural: "people") + " online"
  end
end
