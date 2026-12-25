module Pali
  module SeedMap
    # Where a hall's parts are (pure): a building walked into, w × d cells
    # (Catalogue: hall) centred on (x, z), its front turned rot quarter turns
    # from +z. Every cell is [x, z].
    Hall = Data.define(:x, :z, :rot, :w, :d) do
      def self.of(model, x, z, rot)
        w, d = Catalogue.model(model).hall
        w, d = d, w if rot.odd?
        new(x:, z:, rot:, w:, d:)
      end

      # The door, in the middle of the front.
      def door = [ x + fx * (w / 2), z + fz * (d / 2) ]

      # The middle of the back row, facing the door.
      def back = [ x - fx * (w / 2 - 1), z - fz * (d / 2 - 1) ]

      def walls = cells.select { edge?(it) } - [ door ]

      def floor = cells - walls

      # Every other cell in front of the back row, but the aisle from the back to the door.
      def seats
        cells.reject { edge?(it) }.reject { |cx, cz| aisle?(cx, cz) || (cx - back[0]) * fx + (cz - back[1]) * fz <= 0 }
      end

      # Where someone from another country opens their eyes: the seat nearest
      # the door, on the left as you come in.
      def arrival = seats.min_by { |cx, cz| [ (cx - door[0]).abs + (cz - door[1]).abs, side(cx, cz) ] }

      private

      # Towards the front.
      def fx = [ 0, 1, 0, -1 ][rot]
      def fz = [ 1, 0, -1, 0 ][rot]

      # Negative on the left of someone coming in (who faces (-fx, -fz)).
      def side(cx, cz) = (cx - door[0]) * fz - (cz - door[1]) * fx

      def cells = (x - w / 2..x + w / 2).to_a.product((z - d / 2..z + d / 2).to_a)
      def edge?((cx, cz)) = (cx - x).abs == w / 2 || (cz - z).abs == d / 2
      def aisle?(cx, cz) = fx.zero? ? cx == x : cz == z
    end
  end
end
