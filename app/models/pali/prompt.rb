# Builds the messages for one NPC turn. The system message is, in order: the
# world's rules (prompts/world.md), the setting where and when they live
# (prompts/<era>-<region>.md), what the language needs said about it, if
# anything (prompts/languages/<code>.md), the persona, what the NPC remembers
# of the learner, the scene, then the learner. All up to the persona never
# changes for an NPC and language, so providers that cache prompt prefixes
# can cache it.
module Pali::Prompt
  DIR = Rails.root.join("app/models/pali/prompts")

  SCRIPTS = {
    iast: "IAST (Latin letters with diacritics, Unicode NFC: ā ī ū ṃ ṅ ñ ṭ ḍ ṇ ḷ, and for Sanskrit also ś ṣ ṛ ṝ ḥ), never Devanagari",
    devanagari: "Devanagari, never Latin letters",
    latin: "ordinary French spelling, with its accents",
    japanese: "ordinary Japanese writing (kanji, hiragana and katakana, as any Japanese person would write it), never rōmaji"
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
    notes = "languages/#{language.code}"
    [ template("world", language), template("#{persona.era.key}-#{persona.region.key}", language),
      (template(notes, language) if DIR.join("#{notes}.md").file?), persona.to_prompt(language) ].compact.join("\n\n")
  end

  def template(name, language)
    DIR.join("#{name}.md").read
       .gsub("{{language}}", language.name)
       .gsub("{{script}}", SCRIPTS.fetch(language.script))
       .gsub("{{pictures}}", "#{Pali::Pictures.words.join(", ")}.")
       .strip
  end
end
