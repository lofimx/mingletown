# Imports Freedoom (BSD-3-Clause; https://freedoom.github.io) as the Doom
# world's base art: textures, flats and the sprites Mingle Town draws.
#
#   bin/rails runner script/doom/import_freedoom.rb            # downloads the release
#   bin/rails runner script/doom/import_freedoom.rb path.zip   # or a release zip you have
#
# Writes public/doom/assets/freedoom.wad (trimmed: no maps, music, sounds,
# demos, menus or monsters), its licence, each character's colour ramp
# (app/models/doom/translations.json), and pictures for pages: each
# character (public/doom/assets/characters/<id>.png) and weapon
# (weapons/<kind>.png). Run it again after changing
# Doom::Character::COLORS.
require "open-uri"
require "tmpdir"

VERSION = "0.13.0"
URL = "https://github.com/freedoom/freedoom/releases/download/v#{VERSION}/freedoom-#{VERSION}.zip"
ASSETS = Rails.root.join("public/doom/assets")
KEEP = %w[ PLAYPAL COLORMAP PNAMES TEXTURE1 TEXTURE2 ].freeze
SPRITES = %w[
  PLAY
  PUNG PISG PISF SHTG SHTF SHT2 CHGG CHGF MISG MISF PLSG PLSF BFGG BFGF SAWG
  MISL PLSS PLSE BFS1 BFE1 PUFF
  CSAW SHOT SGN2 MGUN LAUN PLAS BFUG
  BAR1 BEXP COLU TLMP TLP2 CAND CBRA ELEC TRE1 TRE2 FCAN COL1 COL2 COL3 COL4
].freeze

Dir.mktmpdir do |dir|
  zip = ARGV.first || File.join(dir, "freedoom.zip").tap { |path| File.binwrite(path, URI.open(URL, &:read)) } # rubocop:disable Security/Open
  system("unzip", "-q", "-o", zip, "-d", dir, exception: true)
  wad = Doom::WadFile.parse(File.binread(Dir.glob(File.join(dir, "**/freedoom2.wad")).first))
  names = wad.lumps.map(&:name)
  section = ->(from, to) { wad.lumps[(names.index(from) + 1)...names.index(to)] }

  lumps = KEEP.filter_map { |n| [ n, wad.lump(n) ] if wad.lump(n) }
  lumps += [ [ "S_START", "" ], *section.("S_START", "S_END").select { SPRITES.include?(it.name[0, 4]) }.map { [ it.name, it.data ] }, [ "S_END", "" ] ]
  lumps += [ [ "P_START", "" ], *section.("P_START", "P_END").map { [ it.name, it.data ] }, [ "P_END", "" ] ]
  lumps += [ [ "F_START", "" ], *section.("F_START", "F_END").map { [ it.name, it.data ] }, [ "F_END", "" ] ]
  FileUtils.mkdir_p(ASSETS.join("characters"))
  File.binwrite(ASSETS.join("freedoom.wad"), Doom::WadFile.write("IWAD", lumps))
  FileUtils.cp(Dir.glob(File.join(dir, "**/COPYING.txt")).first, ASSETS.join("freedoom-COPYING.txt"))

  palette = Doom::Palette.from_playpal(wad.lump("PLAYPAL"))
  ramps = Doom::Character::COLORS.to_h { |id, color| [ id, color ? Doom::Translation.ramp(palette, color) : {} ] }
  File.write(Rails.root.join("app/models/doom/translations.json"), JSON.pretty_generate(ramps) + "\n")

  png = lambda do |lump, path, ramp = {}|
    picture = Doom::Picture.decode(wad.lump(lump))
    rgba = picture.pixels.map { |i| i.nil? ? [ 0, 0, 0, 0 ] : [ *palette[ramp.fetch(i, i)], 255 ] }.flatten.pack("C*")
    File.binwrite(path, Doom::Png.encode(picture.width, picture.height, rgba))
  end
  ramps.each { |id, ramp| png.("PLAYA1", ASSETS.join("characters/#{id}.png"), ramp) }
  FileUtils.mkdir_p(ASSETS.join("weapons"))
  Doom::Weapons.art.each { |kind, lump| png.(lump, ASSETS.join("weapons/#{kind}.png")) }
  puts "freedoom.wad: #{lumps.size} lumps, #{File.size(ASSETS.join('freedoom.wad')) / 1024} KB; #{ramps.size} characters"
end
