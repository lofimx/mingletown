module Pali
  # Which call options each OpenRouter model's providers accept
  # (supported_parameters, from the public model list, cached for a day), so
  # NPC and summary calls send only those: with require_parameters (which
  # strict JSON needs), an option no provider takes leaves nobody to answer.
  # As the eval runner does (script/pali/eval/lib/pali_eval.rb).
  module ModelParameters
    CACHE_KEY = "pali/openrouter/supported_parameters".freeze
    TTL = 1.day
    SAFE = %i[ max_tokens ].freeze # sent when the list can't be had

    module_function

    # +options+ cut down to what +model+ supports. Unconfigured (tests),
    # they're left as they are; if the list can't be fetched, only SAFE ones go.
    def filter(model, options, client: OpenRouter.configured)
      return options unless client

      supported = by_model(client)[model] or return options.slice(*SAFE)
      options.select { |name, _| supported.include?(name.to_s) }
    rescue OpenRouter::Error, JSON::ParserError, KeyError => e
      Rails.logger.warn("Pali model parameters: #{e.message}")
      options.slice(*SAFE)
    end

    def by_model(client)
      Rails.cache.fetch(CACHE_KEY, expires_in: TTL) do
        response = client.get("models")
        raise OpenRouter::Error.from(response) unless response.ok?

        response.json.fetch("data").to_h { [ it.fetch("id"), Array(it["supported_parameters"]) ] }
      end
    end
  end
end
