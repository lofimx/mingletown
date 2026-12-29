# A push-to-talk clip the world's recogniser heard (Pali::Listening): when,
# in which language, by which engine, how long, what it cost, what was heard and the
# hints it had. The audio is Pali::Recording's, if it's kept.
class Pali::Hearing < ApplicationRecord
  self.table_name = "pl_hearings"

  belongs_to :player, class_name: "Pali::Player"
end
