# A push-to-talk clip the world's recogniser heard (Pali::Listening): when,
# in which language, by which engine, how long, and what it cost. Neither
# the audio nor what was heard is kept.
class Pali::Hearing < ApplicationRecord
  self.table_name = "pl_hearings"

  belongs_to :player, class_name: "Pali::Player"
end
