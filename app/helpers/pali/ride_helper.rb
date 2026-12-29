module Pali
  module RideHelper
    # What the ride's page starts from (app/frontend/pali/ride/RideGame).
    def pl_ride_config(ride, destination)
      speech = Speech::Config.current
      {
        assetsUrl: "/pali/assets", url: pali_space_ride_path(space), ride: ride.as_wire, seconds: Ride::SECONDS, destination: destination.name,
        character: "characters/#{Character.model(player.character, destination.era)}",
        kitchen: Galley::KINDS.index_with { |kind| { question: Galley.question(kind).to_h, menu: Galley.menu(kind).map { pl_dish(it) } } },
        speech: speech.to_world,
        hearing: ({ url: pali_hearings_path, keepUrl: pali_recordings_path, maxSeconds: speech.world_max_seconds } if OpenRouter.api_key.present?)
      }
    end

    # A round button on the ride's remote, with a picture (under the assets): named in French, described in English.
    def pl_remote_button(press, name, english, picture, **options)
      tag.button(type: "button", class: "pl-remote__button", "aria-label": name, "aria-description": english, data: { press:, name:, tooltip: name }, **options) do
        image_tag("/pali/assets/#{picture}.png", alt: "", width: 96, height: 96)
      end
    end

    private

    def pl_dish(item) = { key: item.key, name: item.name, word: item.word(Language.fetch("fr")), picture: item.as_wire[:picture] }
  end
end
