require "test_helper"

# Capharnaüm's bookshops: reading aloud (recitals) and the wall of drawings.
class Pali::BookshopsTest < ActionDispatch::IntegrationTest
  include FakeOpenRouter::Helpers

  PASSAGE = Pali::Library.passage("corbeau")

  setup do
    pali_space
    @name = "Rae"
    enter @name
    @player = Pali::Player.find_by!(username_key: "rae")
    be_at 14, 8
  end

  def enter(name)
    log_in name
    post pali_character_path, params: { character: "leaf" }
  end

  def be_at(x, z, map: "ruelles") = @player.enter(pali_map(map), at: { "x" => x, "z" => z })

  def json = JSON.parse(response.body)

  def answering(content)
    fake = FakeOpenRouter.new.on("/models", body: { data: [] })
    fake.on("chat/completions", body: { choices: [ { message: { content: content.to_json } } ], usage: { cost: 0.0004 } })
    with_open_router(fake) { yield fake }
  end

  def wav(seconds = 0.5) = Rack::Test::UploadedFile.new(StringIO.new(lab_wav(seconds)), "audio/wav", original_filename: "a.wav")

  def png = Rack::Test::UploadedFile.new(file_fixture("pali_goat.png"), "image/png")

  def verdict(**changes) = { seen: "A white goat on a mountain.", fit: true, fits_story: true, comment: "Quelle belle chèvre !", comment_english: "What a lovely goat!", **changes }

  test "typed carefully, a passage wins the book of riddles" do
    post pali_recitals_path, params: { passage: "corbeau", text: PASSAGE.text }
    assert_response :success
    assert_equal [ 100, nil, true ], json.values_at("accuracy", "drama", "won")
    assert_equal [ "ga_lecture", "enigmes" ], [ json["quest"]["quest"], json["quest"]["given"].sole["key"] ]

    post pali_recitals_path, params: { passage: "cigale", text: "La Cigale" }
    assert_equal [ false, nil ], json.values_at("won", "quest")
  end

  test "read aloud, it's heard by the reading model, and the recording is kept, unless they'd rather not" do
    answering(heard: PASSAGE.text, drama: 4, comment: "Bravo !", comment_english: "Bravo!") do |fake|
      post pali_recitals_path, params: { passage: "corbeau", audio: wav }
      assert_equal [ true, 4, "Bravo !" ], json.values_at("won", "drama", "comment")
      assert_equal "deny", fake.sent("chat/completions").sole.json.dig("provider", "data_collection")
    end
    assert_equal 1, Pali::Hearing.where(player: @player).count
    kept = Pali::Recording.sole
    assert_equal [ "recital", "heard", PASSAGE.text, PASSAGE.text ], [ kept.source, kept.outcome, kept.heard, kept.expected ]
    answering(heard: PASSAGE.text, drama: 4, comment: "Bravo !", comment_english: "Bravo!") { post pali_recitals_path, params: { passage: "corbeau", audio: wav, keep: "0" } }
    assert_equal 1, Pali::Recording.count
  end

  test "only on the stage, only a known passage, and only a short WAV" do
    post pali_recitals_path, params: { passage: "corbeau", audio: Rack::Test::UploadedFile.new(StringIO.new("RIFFno"), "audio/wav", original_filename: "a.wav") }
    assert_equal "format", json["error"]
    post pali_recitals_path, params: { passage: "corbeau", audio: wav(61) }
    assert_equal "too_long", json["error"]
    post pali_recitals_path, params: { passage: "corneille", text: "x" }
    assert_equal "format", json["error"]
    be_at 4, 9
    post pali_recitals_path, params: { passage: "corbeau", text: PASSAGE.text }
    assert_equal "away", json["error"]
  end

  test "a drawing that fits is hung with its artist's name, for everyone, and finishes the owl's quest" do
    be_at 20, 6
    Pali::Quests.new(@player).act("story")
    be_at 20, 9
    answering(verdict) { post pali_drawings_path, params: { image: png } }
    assert_equal [ true, "Quelle belle chèvre !", "clochette" ], [ json["hung"], json["comment"], json["quest"]["given"].sole["key"] ]

    enter "Sam"
    get pali_drawings_path
    hung = json["drawings"].find { it["artist"] == @name }
    assert_equal [ "A white goat on a mountain.", false, false ], [ hung["seen"], hung["mine"], json["admin"] ]
    get hung["image"]
    assert_equal [ 200, "image/png" ], [ response.status, response.media_type ]
    delete pali_drawing_path(hung["id"])
    assert_response :not_found
  end

  test "one that can't hang isn't kept, and the visitor is told kindly" do
    be_at 20, 9
    answering(verdict(fit: false, comment: "Pas ici.")) { post pali_drawings_path, params: { words: "Mon adresse est…" } }
    assert_equal [ false, "Pas ici.", nil ], json.values_at("hung", "comment", "quest")
    assert_equal 0, Pali::Drawing.where(player: @player).count
  end

  test "words will do instead; their artist can take them down" do
    be_at 20, 9
    answering(verdict) { post pali_drawings_path, params: { words: "La liberté." } }
    get pali_drawings_path
    mine = json["drawings"].find { it["mine"] }
    assert_equal [ "La liberté.", nil ], mine.values_at("words", "image")
    delete pali_drawing_path(mine["id"])
    assert_response :no_content
    get pali_drawings_path
    assert_not json["drawings"].any? { it["mine"] }
  end

  test "nothing, something that isn't a picture, or drawing from across the square is refused" do
    be_at 20, 9
    post pali_drawings_path, params: { words: "  " }
    assert_equal "empty", json["error"]
    post pali_drawings_path, params: { image: Rack::Test::UploadedFile.new(StringIO.new("<svg/>"), "image/png", original_filename: "a.png") }
    assert_equal "format", json["error"]
    be_at 4, 9
    post pali_drawings_path, params: { words: "La liberté." }
    assert_equal "away", json["error"]
  end
end
