# Pali: a language-learning world in ancient and modern India
# (plans/2026-12-24-pali-first-pass.md). Its tables are pl_*, its routes
# /pali, its frontend app/frontend/pali/. One space (the seed space) with a
# map per place; each map has an era.
module Pali
  WORLD = "pali".freeze

  def self.table_name_prefix = "pl_"
end
