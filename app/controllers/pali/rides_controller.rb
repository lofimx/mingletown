module Pali
  # The underground rollercoaster (plans/2026-12-26-6-underground-ride.md):
  # the page of the trip a player is on (Pali::Ride; none: back to the
  # space), and what they do on it, answered in JSON.
  #
  #   update    {progress, speed, reclined, asleep}: how it's going → the ride (Pali::Ride#as_wire)
  #   order     {kind: "meal" | "snack", dish | text}: from the train's kitchen
  #       (Pali::Galley) → {say: {fr, en}, item | null, ride}
  #   merveille → {merveille, ride}: this trip's, from halfway; asked again, the same one
  #   arrival   → {url}: out of the train at the other end. It may be taken at any
  #       time (the Exit): there's nothing to win by riding to the end.
  #
  # or { error: "no_ride" | "not_yet" | "served" | "format" | "tired" }.
  class RidesController < BaseController
    before_action :require_space_entry
    before_action :require_ride, except: :show
    rate_limit to: 20, within: 1.minute, only: :order, with: -> { render json: { error: "tired" }, status: :too_many_requests }

    def show
      return if require_character
      return redirect_to(pali_space_path(space)) unless ride

      @destination = space.maps.live.find_by(slug: ride.to_slug) and return
      ride.destroy! # that station has closed
      redirect_to pali_space_path(space)
    end

    def update
      render json: ride.report(params.permit(:progress, :speed, :reclined, :asleep).to_h).as_wire
    end

    def order
      kind = params[:kind].to_s
      return refuse("format") unless Galley::KINDS.include?(kind)

      return refuse("served", :conflict) if ride.served?(kind)

      item = params[:dish].present? ? Galley.dish(params[:dish]) : ordered(params[:text].to_s.strip.first(Galley::MAX_ORDER), kind)
      return refuse("format") unless item

      ride.with_lock { serve(item, kind) }
    end

    def merveille
      return refuse("not_yet", :conflict) unless ride.halfway?

      given = ride.with_lock do
        ride.update!(merveille: OwnedMerveille.give(player).key) unless ride.merveille
        Merveille.find(ride.merveille)
      end
      render json: { merveille: given.as_wire, ride: ride.as_wire }
    end

    def arrival
      target = space.maps.live.find_by(slug: ride.to_slug)
      at = ride.arrive
      target ? player.enter(target, at:) : ride.destroy!
      render json: { url: target ? pali_space_map_path(space, target) : pali_space_path(space) }
    end

    private

    # Theirs, and boarded in this space.
    def ride = @ride ||= (player.ride if player.map&.space_id == space.id)

    def require_ride
      refuse("no_ride", :not_found) unless ride
    end

    def serve(item, kind)
      return refuse("served", :conflict) if ride.served?(kind)
      return answer(Galley.not_food) if item == Galley::Order::REFUSED
      return answer(Galley.still_have(item)) unless player.keep(item.key)

      ride.update!(kind => item.key)
      answer(Galley.served(item, kind), item)
    end

    def answer(line, item = nil) = render(json: { say: line.to_h, item: item&.as_wire, ride: ride.as_wire })

    # What +text+ asks for: a dish on the menu, any other food, or REFUSED.
    # Nil if it's empty. If nothing can sort it, it's food.
    def ordered(text, kind)
      return if text.empty?

      Galley.named(text) || case (sorted = sort(text))
                            when Galley::Order::REFUSED then sorted
                            when nil, Galley::Order::OTHER then Galley.generic(kind)
                            else Galley.dish(sorted)
                            end
    end

    def sort(text)
      config = TalkConfig.current
      llm = Llm.configured(timeout: config.order_timeout, account: player.cloud_account("order")) or return
      call = llm.complete(model: config.order_model, messages: Galley::Order.messages(text), schema: Galley::Order.schema,
                          schema_name: "order", **config.call_options(:order, config.order_model))
      Galley::Order.parse(call.content)
    rescue OpenRouter::Error => e
      logger.warn("Pali order failed: #{e.message}")
      nil
    end

    def refuse(error, status = :unprocessable_content) = render(json: { error: }, status:)
  end
end
