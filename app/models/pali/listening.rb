# The world's push-to-talk (phase 7): what a learner said to an NPC, heard
# by the language's default recogniser (config/pali/speech.yml defaults.asr)
# and given back as canonical text. The clean-up only changes the script
# (Devanagari read as Latin: Pali::Script.normalise), never the words: the
# learner's mistakes are theirs to see. The recogniser is helped with the
# NPC's names, what the learner carries and the words they know as keyterms (where the model
# takes them), never a sentence it could echo back. Each clip is recorded
# (Pali::Hearing) for the limits in Pali::Usage.
class Pali::Listening
  Heard = Data.define(:text, :canonical, :ms)

  class NotHeard < StandardError; end

  def initialize(client:, config: Pali::Speech::Config.current)
    @client = client
    @config = config
  end

  def hear(player:, language:, audio:, persona: nil)
    engine = @config.defaults.dig("asr", language.code, "engine") or raise NotHeard, "no recogniser for #{language.code}"
    transcript = transcribe(engine, language, audio, keyterms(player, language, persona))
    Pali::Hearing.create!(player:, language: language.code, engine:, seconds: transcript.seconds, cost: transcript.cost.to_f, ms: transcript.ms)
    Heard.new(text: transcript.text, canonical: transcript.text.present? ? Pali::Script.normalise(transcript.text, language) : "", ms: transcript.ms)
  end

  private

  def keyterms(player, language, persona)
    names = persona ? [ persona.name(language) ].compact.flat_map(&:split) : []
    carried = player.inventory_items.order(:created_at, :id).pluck(:item).filter_map { Pali::Catalogue.item(it)&.word(language) }
    names + carried + player.vocab.in_language(language).known.order(last_seen_at: :desc).limit(Pali::Speech::Stt::MAX_KEYTERMS).pluck(:lemma)
  end

  def transcribe(engine, language, audio, keyterms)
    kind, model_id = engine.split(":", 2)
    case kind
    when "stt"
      model = Pali::Speech::Catalogue.fetch(@client, kind: :stt).find { it.id == model_id } or raise NotHeard, "no STT model #{model_id}"
      Pali::Speech::Stt.transcribe(@client, model:, audio:, format: "wav", language: @config.stt_language(language), keyterms:)
    when "chat"
      Pali::Speech::AudioChat.transcribe(Pali::Llm.new(client: @client), model: model_id, language:, audio:, format: "wav", expected: nil, known: keyterms)
    when "local"
      local = Pali::Speech::LocalHttp.configured or raise NotHeard, "no local ASR server"
      local.transcribe(audio:, language:, prompt: nil)
    else
      raise NotHeard, "unknown engine #{engine}"
    end
  end
end
