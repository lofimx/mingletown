require "test_helper"

class Pali::PersonaTest < ActiveSupport::TestCase
  # The voices of the engine that speaks each language in the world (config/pali/speech.yml; their config.json).
  PALI_VOICES = %w[ priya ananya arjun vikram ].freeze
  VOICES = { "hi" => PALI_VOICES, "fr" => %w[ camille chloe manon louis antoine julien mathis etienne ], "ja" => %w[ yuki sakura haruka aoi haruto ] }.freeze

  test "every NPC has a voice of the world's engine, at a sensible speed" do
    Pali::Persona.all.each do |persona|
      assert_includes VOICES.fetch(persona.region.local.code), persona.voice["name"], persona.id
      assert_includes PALI_VOICES, persona.voice["pali"], "#{persona.id}'s voice for Pali" if persona.region.key != "india" && persona.era.key != "dream" # (Gallia speaks only French)
      assert_includes 0.8..1.2, persona.voice["speed"], persona.id
    end
  end
end
