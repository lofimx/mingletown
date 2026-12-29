module Framework
  # Whether somebody at a cell can't get away from it (pure): it isn't
  # +open+ (no ground, or something's in the way), or no way out (+outs+:
  # cells) can be walked to from it, though one can from +start+, where
  # they'd be put instead. +hops+ are steps that aren't to the next cell:
  # { cell => [cells] }. Where nobody could get out anyway, nobody's trapped.
  module Trapped
    STEPS = [ [ 1, 0 ], [ -1, 0 ], [ 0, 1 ], [ 0, -1 ] ].freeze

    module_function

    def at?(cell, open:, outs:, start:, hops: {})
      return false if cell == start
      return true unless open.include?(cell)

      away?(start, open, outs, hops) && !away?(cell, open, outs, hops)
    end

    def away?(from, open, outs, hops)
      seen, queue = Set[from], [ from ]
      while (cell = queue.shift)
        return true if outs.include?(cell)

        [ *STEPS.map { |dx, dz| [ cell[0] + dx, cell[1] + dz ] }, *hops[cell] ].each { queue << it if open.include?(it) && seen.add?(it) }
      end
      false
    end
  end
end
