module Doom
  # What moderators set on a Doom map's settings page, applied to its
  # map_data (pure): words on its signs and characters (by thing index), and
  # where each exit leads (by line index; one of the space's other maps,
  # arriving at its spawn). Returns a Result: map_data, or why not.
  module MapSettings
    Result = Data.define(:map_data, :errors) do
      def ok? = errors.empty?
    end

    # +signs+: {thing => {text, dynamic, link: {label, path}}}; +portals+:
    # {line => slug or ""}; +destinations+: {slug => {name, arrive: {x, z}}}.
    def self.call(map_data, signs:, portals:, destinations:)
      errors = []
      objects = map_data.fetch("objects", []).map do |object|
        settings = signs[object["thing"].to_s]
        kind = Usables.describe(object)&.fetch("kind")
        next object.except("sign") unless settings.is_a?(Hash) && %w[sign npc].include?(kind)

        sign = sign(settings, kind, "The #{Things.get(object['type']).name.downcase} at #{object['x']}, #{object['z']}", errors)
        sign ? object.merge("sign" => sign) : object
      end
      exits = map_data.fetch("exits", []).map do |exit|
        slug = portals[exit["line"].to_s].to_s
        next nil if slug.empty?

        to = destinations[slug]
        next errors << "The exit at #{exit['x']}, #{exit['z']} leads to a map that isn't in this space." unless to
        exit.slice("line", "x", "z").merge("to" => slug, "label" => to["name"], "arrive" => to["arrive"])
      end.select { it.is_a?(Hash) }
      Result.new(map_data: map_data.merge("objects" => objects, "portals" => exits), errors:)
    end

    def self.sign(settings, kind, what, errors)
      text = Framework::SignText.clean(settings["text"])
      if text.nil?
        errors << "#{what} is too long: #{Framework::SignText::LIMITS}."
        return nil
      end
      return { "text" => text } if kind == "npc"

      link = Framework::SignLink.clean(settings["link"].respond_to?(:to_h) ? settings["link"].to_h : settings["link"])
      if link.is_a?(Framework::SignLink::Invalid)
        errors << "#{what} #{link.message}."
        return nil
      end

      { "text" => text, "dynamic" => ActiveModel::Type::Boolean.new.cast(settings["dynamic"]) == true, **({ "link" => link } if link) }
    end
    private_class_method :sign
  end
end
