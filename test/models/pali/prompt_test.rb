require "test_helper"

class Pali::PersonaTest < ActiveSupport::TestCase
  test "every persona loads, belongs to an era and has a name in each language spoken there" do
    assert_operator Pali::Persona.all.size, :>=, 10
    Pali::Persona.all.each do |persona|
      assert_includes Pali::Era.all, persona.era, persona.id
      persona.languages.each { |language| assert persona.name(language).present?, "#{persona.id} has no #{language.name} name" }
      %i[ role personality speech ].each { |field| assert persona.public_send(field).present?, "#{persona.id} has no #{field}" }
    end
  end

  test "the potter lives in the ancient village; the cook at Dhamma Sineru today" do
    assert_equal "ancient", Pali::Persona.fetch("potter").era.key
    assert_equal "modern", Pali::Persona.fetch("cook").era.key
    assert_raises(KeyError) { Pali::Persona.fetch("buddha") }
  end
end

class Pali::LearnerTest < ActiveSupport::TestCase
  test "a learner's block lists their level, known words and newest words" do
    learner = Pali::Learner.new(level: 1, known: %w[ aja gāma ], recent: %w[ udapāna ])
    block = learner.to_prompt

    assert_includes block, "Level 1 of 5"
    assert_includes block, "aja, gāma"
    assert_includes block, "udapāna"
  end

  test "a newcomer knows nothing yet" do
    assert_includes Pali::Learner.new(level: 1, known: [], recent: []).to_prompt, "no words yet"
  end
end

class Pali::PromptTest < ActiveSupport::TestCase
  setup do
    @learner = Pali::Learner.new(level: 2, known: %w[ aja ], recent: [])
    @potter = Pali::Persona.fetch("potter")
  end

  def messages(language: "pi", persona: @potter, history: [], player: "kahaṃ ajo?")
    Pali::Prompt.messages(language: Pali::Language.fetch(language), persona:, learner: @learner, history:, player:)
  end

  test "one system message: the world's rules, the era's setting, the persona, then the learner" do
    system = messages.first
    assert_equal "system", system[:role]

    content = system[:content]
    rules, setting, persona, learner = [ "speak only Pali", "Sāvatthī", @potter.name(Pali::Language.fetch("pi")), "Level 2 of 5" ].map { content.index(it) }
    assert [ rules, setting, persona, learner ].all?, content
    assert_operator rules, :<, setting
    assert_operator setting, :<, persona
    assert_operator persona, :<, learner
  end

  test "the scene comes after the persona and before the learner" do
    content = Pali::Prompt.messages(language: Pali::Language.fetch("pi"), persona: @potter, learner: @learner, history: [], player: "x",
                                    scene: "The learner walks into the yard at dusk.").first[:content]
    scene = content.index("# Right now\n\nThe learner walks into the yard at dusk.")
    assert_operator content.index("# Who you are"), :<, scene
    assert_operator scene, :<, content.index(Pali::Learner::HEADING)
  end

  test "the prompt names the conversation's language and its script" do
    assert_includes messages(language: "sa").first[:content], "speak only Sanskrit"
    assert_includes messages(language: "sa").first[:content], "IAST"

    hindi = messages(language: "hi", persona: Pali::Persona.fetch("cook")).first[:content]
    assert_includes hindi, "speak only Hindi"
    assert_includes hindi, "Devanagari"
    assert_includes hindi, "Sikkim"
  end

  test "abroad: that country's setting, and how its language is spoken" do
    quebec = messages(language: "fr", persona: Pali::Persona.fetch("qc_manager")).first[:content]
    assert_includes quebec, "speak only French"
    assert_includes quebec, "dépanneur"
    france = messages(language: "fr", persona: Pali::Persona.fetch("fr_manager")).first[:content]
    assert_includes france, "Champignelles"
    japan = messages(language: "ja", persona: Pali::Persona.fetch("jp_manager")).first[:content]
    assert_includes japan, "speak only Japanese"
    assert_includes japan, "Mutsuzawa"
    pali = messages(language: "pi", persona: Pali::Persona.fetch("jp_manager")).first[:content]
    assert_includes pali, "speak only Pali"
  end

  test "French prompts list the words there are pictures of, within the part that never changes" do
    content = messages(language: "fr", persona: Pali::Persona.fetch("ga_pompon")).first[:content]
    assert_includes content, "pomme, poire,"
    assert_includes content, "rouge, bleu,"
    assert_not_includes content, "{{"
    assert_operator content.index("pomme, poire"), :<, content.index("# Who you are")
  end

  test "a persona speaks only its own era's languages" do
    assert_raises(ArgumentError) { messages(language: "hi") }
  end

  test "earlier turns come before the player's new message" do
    history = [ { player: "namo", npc: "namo, sahāya." } ]
    roles = messages(history:).map { it[:role] }
    assert_equal %w[ system user assistant user ], roles
    assert_equal "kahaṃ ajo?", messages(history:).last[:content]
  end

  test "the fixed parts don't depend on the learner, so providers can cache them" do
    other = Pali::Prompt.messages(language: Pali::Language.fetch("pi"), persona: @potter,
                                  learner: Pali::Learner.new(level: 4, known: %w[ gāma ], recent: []), history: [], player: "x")
    fixed = ->(m) { m.first[:content].split(Pali::Learner::HEADING).first }
    assert_equal fixed.(messages), fixed.(other)
  end
end
