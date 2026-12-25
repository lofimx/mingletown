# One month's cloud usage added up (pure): in all, and by user, service or
# model, the costliest first.
class Pali::CloudUsage::Report
  Line = Data.define(:name, *Pali::CloudUsage::COUNTS) do
    def self.sum(name, rows) = new(name:, **Pali::CloudUsage::COUNTS.index_with { |count| rows.sum(&count) })

    # Its part of +total+'s cost, in per cent.
    def share(total) = total.cost.zero? ? 0 : (100 * cost / total.cost).round
  end

  def initialize(rows)
    @rows = rows.to_a
  end

  def any? = @rows.any?

  def total = Line.sum("Total", @rows)

  def by_user = by { it.username_key.presence || "(no one: scripts)" }

  def by_service = by { Pali::CloudUsage::SERVICES.fetch(it.service, it.service) }

  def by_model = by(&:model)

  private

  def by(&) = @rows.group_by(&).map { |name, rows| Line.sum(name, rows) }.sort_by { [ -it.cost, -it.calls, it.name ] }
end
