# A browser speech engine from config/pali/speech.yml, and whether its files
# are installed under public/pali/speech/<id>/.
Pali::Speech::Engine = Data.define(:id, :label, :kind, :licence, :lab_only, :files) do
  def installed?(root = Rails.public_path.join("pali/speech", id))
    files.all? { root.join(it).file? }
  end

  def url = "/pali/speech/#{id}/"
end
