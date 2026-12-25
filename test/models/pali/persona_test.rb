require "test_helper"

class Pali::PersonaTest < ActiveSupport::TestCase
  # Kitten TTS 2's Hindi voices (its config.json): the world's engine.
  KITTEN_VOICES = %w[ priya ananya arjun vikram ].freeze

  test "every NPC has a voice of the world's engine, at a sensible speed" do
    Pali::Persona.all.each do |persona|
      assert_includes KITTEN_VOICES, persona.voice["name"], persona.id
      assert_includes 0.8..1.2, persona.voice["speed"], persona.id
    end
  end
end
