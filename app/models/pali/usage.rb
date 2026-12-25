module Pali
  # The limits on NPC conversations (TalkConfig): a player may send so many
  # messages a day, and all NPC calls together may cost so much a month
  # (both by UTC). Past either, NPCs answer with their tired line and no
  # call is made. Counted from pl_utterances; what the recogniser heard
  # (pl_hearings) counts too: as many clips a day as messages, and its cost
  # towards the month's.
  module Usage
    module_function

    # Messages +player+ has sent today, the one being answered included.
    def messages_today(player, now: Time.current)
      Utterance.learners.joins(:conversation).where(conversation: { player_id: player.id })
               .where(created_at: now.utc.beginning_of_day..).count
    end

    # What NPC replies this month have cost, plus (erring high) all the
    # summarising of conversations that were active this month.
    def spent_this_month(now: Time.current)
      month = (now.utc.beginning_of_month..)
      Utterance.where(created_at: month).sum(:cost).to_f + Conversation.where(updated_at: month).sum(:summary_cost).to_f +
        Hearing.where(created_at: month).sum(:cost).to_f
    end

    # Clips +player+'s had heard today (Pali::Listening).
    def heard_today(player, now: Time.current) = Hearing.where(player:, created_at: now.utc.beginning_of_day..).count

    # Why +player+ can't be heard now (:daily or :monthly), or nil.
    def deaf(player, config: TalkConfig.current, now: Time.current)
      return :daily if heard_today(player, now:) >= config.daily_messages
      :monthly if spent_this_month(now:) >= config.monthly_ceiling
    end

    # Why +player+ gets the tired line now (:daily or :monthly), or nil.
    def tired(player, config: TalkConfig.current, now: Time.current)
      return :daily if messages_today(player, now:) > config.daily_messages
      :monthly if spent_this_month(now:) >= config.monthly_ceiling
    end
  end
end
