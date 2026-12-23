require "test_helper"

# A space's Maps and WADs pages (/doom/spaces/:slug/manage): moderators only,
# uploads kept with Active Storage, and maps made from them.
class Doom::ManageTest < ActionDispatch::IntegrationTest
  setup { @space = make_space("annex", template: "office", world: Doom) }

  def office_upload = Rack::Test::UploadedFile.new(Doom::Wad::OFFICE, "application/octet-stream", true, original_filename: "Second Office.wad")

  test "only the space's moderators see the pages; everyone else gets a 404" do
    log_in "Passer"
    get doom_space_manage_root_path(@space)
    assert_response :not_found
    post doom_space_manage_wads_path(@space), params: { wad: { file: office_upload } }
    assert_response :not_found
    assert_equal 1, @space.wads.count

    log_in "Owner", password: "hunter2hunter2"
    get doom_space_manage_root_path(@space)
    assert_response :success
    assert_select "h1", "Maps and WADs: Annex"
  end

  test "a moderator uploads a WAD, makes a map from one of its maps, and can't delete a WAD a map uses" do
    log_in "Owner", password: "hunter2hunter2"
    post doom_space_manage_wads_path(@space), params: { wad: { file: office_upload } }
    assert_redirected_to doom_space_manage_root_path(@space)
    assert_equal "Second Office uploaded, with 4 maps you can use.", flash[:notice]
    wad = @space.wads.find_by!(name: "Second Office")
    assert wad.file.attached?

    post doom_space_manage_maps_path(@space), params: { map: { name: "Quiet Room", slug: "quiet", source: "#{wad.id}:MAP03" } }
    map = @space.maps.find_by!(slug: "quiet")
    assert_redirected_to edit_doom_space_manage_map_path(@space, map)
    assert_equal [ wad.id, "MAP03" ], map.map_data.values_at("wad_id", "lump")

    delete doom_space_manage_wad_path(@space, wad)
    assert_match "can't be deleted: Quiet Room uses it", flash[:alert]
    assert @space.wads.exists?(wad.id)
  end

  test "an upload that isn't a WAD is refused with the reason" do
    log_in "Owner", password: "hunter2hunter2"
    notes = Rack::Test::UploadedFile.new(StringIO.new(+"hello"), "text/plain", original_filename: "notes.txt")
    post doom_space_manage_wads_path(@space), params: { wad: { file: notes } }
    assert_equal "Couldn't upload notes.txt: This isn't a WAD file (it should start with IWAD or PWAD).", flash[:alert]
    assert_equal 1, @space.wads.count
  end

  test "the map page gives the browser its WAD as a blob link" do
    log_in "Owner", password: "hunter2hunter2"
    get doom_space_map_path(@space, "lobby"), as: :json
    assert_response :success
    assert_match %r{\A/rails/active_storage/blobs/}, response.parsed_body["wad_url"]
  end
end
