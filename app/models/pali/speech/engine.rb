# A browser speech engine from config/pali/speech.yml, and whether its files
# are installed under public/pali/speech/<id>/. +languages+: the codes it speaks.
# +about+: how it's offered to players in Account settings, if it is.
Pali::Speech::Engine = Data.define(:id, :label, :kind, :licence, :lab_only, :languages, :files, :about) do
  def installed?(root = Rails.public_path.join("pali/speech", id))
    files.all? { root.join(it).file? }
  end

  def url = "/pali/speech/#{id}/"
end
