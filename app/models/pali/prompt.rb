# Builds the messages for one NPC turn. The system message is, in order: the
# world's rules (prompts/world.md), the era's setting (prompts/<era>.md), the
# persona, what the NPC remembers of the learner, the scene, then the learner. The first three never change for an NPC and
# language, so providers that cache prompt prefixes can cache them.
module Pali::Prompt
  DIR = Rails.root.join("app/models/pali/prompts")

  SCRIPTS = {
    latin: "IAST (Latin letters with diacritics, Unicode NFC: ā ī ū ṃ ṅ ñ ṭ ḍ ṇ ḷ, and for Sanskrit also ś ṣ ṛ ṝ ḥ), never Devanagari",
    devanagari: "Devanagari, never Latin letters"
  }.freeze

  module_function

  # memory: what the NPC remembers of earlier talks (Pali::Summary), in
  # English, or nil. scene: what's happening right now, in English (where,
  # when, quest state), or nil. history: earlier turns, oldest first, as
  # [{player:, npc:}] (the NPC's line as plain text).
  def messages(language:, persona:, learner:, history:, player:, memory: nil, scene: nil)
    raise ArgumentError, "#{persona.id} doesn't speak #{language.name}" unless persona.speaks?(language)

    system = [
      fixed(language, persona),
      ("# What you remember of this learner\n\n#{memory}" if memory.present?),
      ("# Right now\n\n#{scene}" if scene.present?),
      learner.to_prompt
    ].compact.join("\n\n")
    turns = history.flat_map { [ { role: "user", content: it[:player] }, { role: "assistant", content: it[:npc] } ] }
    [ { role: "system", content: system }, *turns, { role: "user", content: player } ]
  end

  def fixed(language, persona)
    [ template("world", language), template(persona.era.key, language), persona.to_prompt(language) ].join("\n\n")
  end

  def template(name, language)
    DIR.join("#{name}.md").read
       .gsub("{{language}}", language.name)
       .gsub("{{script}}", SCRIPTS.fetch(language.script))
       .strip
  end
end
