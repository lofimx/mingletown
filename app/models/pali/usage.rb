module Pali
  # The limit on NPC conversations (TalkConfig): a player may send so many
  # messages a day (UTC), and have as many clips heard (Pali::Listening).
  # Past it, NPCs answer with their tired line and no call is made. Spending
  # is limited by OpenRouter, not here; Pali::CloudUsage keeps the accounts.
  module Usage
    module_function

    # Messages +player+ has sent today, the one being answered included.
    def messages_today(player, now: Time.current)
      Utterance.learners.joins(:conversation).where(conversation: { player_id: player.id })
               .where(created_at: now.utc.beginning_of_day..).count
    end

    # Clips +player+'s had heard today.
    def heard_today(player, now: Time.current) = Hearing.where(player:, created_at: now.utc.beginning_of_day..).count

    # Whether +player+ can't be heard any more today.
    def deaf?(player, config: TalkConfig.current, now: Time.current) = heard_today(player, now:) >= config.daily_messages

    # Whether +player+ gets the tired line now.
    def tired?(player, config: TalkConfig.current, now: Time.current) = messages_today(player, now:) > config.daily_messages
  end
end
