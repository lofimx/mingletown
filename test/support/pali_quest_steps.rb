# Standing somewhere in the Pali world and talking, with NPCs' replies
# scripted (for tests that fake OpenRouter).
module PaliQuestSteps
  include FakeOpenRouter::Helpers

  EVENT = { item: nil, quest: nil, step: nil, place: nil }.freeze

  # A reply saying +words+ ([text, gloss], or [text, gloss, reading] and
  # perhaps the grammar in Japanese), with +events+.
  def npc_reply(words, events = [])
    say = words.map do |text, gloss, reading, grammar|
      { text:, lemma: gloss && text, gloss:, grammar: gloss && (grammar || "word") }.merge(reading ? { reading: } : {})
    end
    { say:, heard: [], gesture: "smiles", events: events.map { EVENT.merge(it) } }.to_json
  end

  # OpenRouter answering as whoever is spoken to: +replies+ by the name in
  # their prompt, one after another (the last again and again); the judge
  # always says yes.
  def scripted(replies)
    waiting = replies.transform_values(&:dup)
    FakeOpenRouter.new.on("chat/completions", content_type: "text/event-stream") do |request|
      if request.json["stream"]
        prompt = request.json["messages"].first["content"]
        mine = waiting.find { |name, _| prompt.include?("Your name is #{name}") }&.last or raise "no reply scripted for: #{prompt[/Your name is .*/]}"
        FakeOpenRouter.sse(mine.size > 1 ? mine.shift : mine.first)
      else
        { model: "m", choices: [ { message: { content: { done: true, reason: "yes" }.to_json } } ], usage: { cost: 0.0001 } }.to_json
      end
    end.on("models", body: { data: [] })
  end

  # Room for a whole quest in one test (tests allow three messages a day).
  def with_chatty_open_router(fake, &)
    Pali::TalkConfig.use(Pali::TalkConfig.current.with(daily_messages: 50)) { with_open_router(fake, &) }
  end

  def stand(name, x, z, facing, map:)
    pali_player(name).update!(map: pali_map(map), x: x.to_f, z: z.to_f, facing:)
    visit pali_space_map_path(pali_space, pali_map(map))
    assert_pali_ready
  end

  # Talks to whoever is in front, saying +text+ in +language+ ("French"), then the block, then away again.
  def talk(text, language:)
    press :space
    within "dialog[data-testid=conversation][open]" do
      fill_in "Your reply, in #{language}", with: text
      click_on "Say"
      yield
    end
    press :escape
    assert_no_selector "dialog[data-testid=conversation][open]"
  end
end
