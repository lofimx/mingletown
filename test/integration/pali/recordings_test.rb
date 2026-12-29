require "test_helper"

class Pali::RecordingsTest < ActionDispatch::IntegrationTest
  include FakeOpenRouter::Helpers

  setup do
    pali_space
    claimed("Ada").update!(admin: true)
  end

  def enter(name = "Pat")
    log_in name
    post pali_character_path, params: { character: "indigo" }
    Pali::Player.find_by!(username_key: name.downcase)
  end

  def upload(bytes = lab_wav(1)) = Rack::Test::UploadedFile.new(StringIO.new(bytes), "audio/wav", original_filename: "whole.wav")

  def send_one(**) = post(pali_recordings_path, params: { audio: upload, source: "conversation", language: "fr", npc: "ga_luc", outcome: "nothing", telemetry: { opened_ms: 1500 }.to_json, ** })

  test "a recording is kept with what was heard, if that was theirs" do
    pat = enter
    mine = Pali::Hearing.create!(player: pat, language: "fr", engine: "stt:x", text: "Luc.")
    other = Pali::Hearing.create!(player: Pali::Player.for(username("Quinn")), language: "fr", engine: "stt:x", text: "Secret")
    send_one outcome: "heard", hearing_id: mine.id
    assert_response :created
    assert_equal [ pat, "ga_luc", "Luc.", %w[ slow ] ], Pali::Recording.sole.then { [ it.player, it.persona, it.heard, it.doubts ] }
    send_one hearing_id: other.id
    assert_nil Pali::Recording.last.hearing
  end

  test "nonsense isn't kept" do
    enter
    send_one audio: upload("nope")
    assert_response :unprocessable_content
    send_one source: "elsewhere"
    assert_response :unprocessable_content
    assert_empty Pali::Recording.all
  end

  test "hidden from everyone but admins" do
    enter
    send_one
    kept = Pali::Recording.sole
    [ pali_admin_recordings_path, pali_admin_recording_path(kept), audio_pali_admin_recording_path(kept) ].each do |path|
      get path
      assert_response :not_found
    end
  end

  test "an admin sees what goes wrong most, listens, writes down what was said, and deletes" do
    enter
    send_one telemetry: { opened_ms: 1500, levels: [ 0.1, 0.1, 0.1 ], cut: [ 0, 8000 ], gain: 2 }.to_json
    kept = Pali::Recording.sole
    log_in "Ada", password: "hunter2hunter2"
    get pali_admin_recordings_path, params: { doubt: "early", language: "fr" }
    assert_select "td", text: "early, slow, unheard"
    get pali_admin_recordings_path, params: { language: "ja" }
    assert_select "p", text: "None."
    get pali_admin_recording_path(kept)
    assert_select "audio", 2
    get audio_pali_admin_recording_path(kept)
    assert_equal lab_wav(1), response.body.b
    get audio_pali_admin_recording_path(kept, sent: 1)
    assert_equal 0.5, Pali::Speech::Wav.info(response.body).seconds
    patch pali_admin_recording_path(kept), params: { recording: { truth: "Bonjour, Luc !", note: "" } }
    assert_equal [ "Bonjour, Luc !", nil ], kept.reload.then { [ it.truth, it.note ] }
    delete pali_admin_recording_path(kept)
    assert_empty Pali::Recording.all
  end
end
