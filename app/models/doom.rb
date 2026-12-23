# Doom: a first-person office world, drawn from Doom WADs with three.js
# (plans/2026-12-22-2-doom-world.md). Its tables are dm_*, its routes /doom,
# its frontend app/frontend/doom/. One cell is 64 map units (Doom::Units).
module Doom
  WORLD = "doom".freeze

  def self.table_name_prefix = "dm_"
end
