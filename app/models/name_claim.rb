# Pure decision: may this login attempt use this name right now?
#
#   unclaimed name  -> allowed unless someone else is online with it
#   claimed name    -> password required; the password holder may take over
#                      their own name even if it is online elsewhere
class NameClaim
  OUTCOMES = %i[ ok invalid password_required wrong_password name_in_use ].freeze

  def self.check(username:, password:, claimed_user:, online_elsewhere:)
    return :invalid unless username.valid?

    if claimed_user
      return :password_required if password.blank?
      return :wrong_password unless claimed_user.authenticate(password)
      return :ok
    end

    online_elsewhere ? :name_in_use : :ok
  end

  MESSAGES = {
    invalid: "Names are 2-20 letters, digits, '_' or '-'.",
    password_required: "This name has already been claimed. Enter its password to use it.",
    wrong_password: "Wrong password for that name.",
    name_in_use: "Someone is online with that name right now. Pick another."
  }.freeze

  def self.message(outcome) = MESSAGES.fetch(outcome)
end
