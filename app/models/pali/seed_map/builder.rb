module Pali
  module SeedMap
    # Builds one map's map_data, cell by cell.
    class Builder
      def initialize
        @ground = {}
        @objects = []
        @portals = []
      end

      def fill = (0...HEIGHT).each { |z| (0...WIDTH).each { |x| ground(yield(x, z), x, z) } }

      def ground(model, x, z) = @ground[[ x, z ]] = { "model" => model, "x" => x, "z" => z, "rot" => 0 }

      def object(model, x, z, rot: 0, **extra)
        @objects << { "model" => model, "x" => x, "z" => z, "rot" => rot, "blocks" => Catalogue.model(model).blocks, **extra }
      end

      # One object per character; "." is nothing.
      def art(rows, legend)
        raise ArgumentError, "art must be #{WIDTH}×#{HEIGHT}" unless rows.size == HEIGHT && rows.all? { it.length == WIDTH }

        rows.each_with_index do |row, z|
          row.each_char.with_index do |c, x|
            next if c == "."

            model, rot = legend.fetch(c)
            object(model, x, z, rot: rot || 0)
          end
        end
      end

      # A building bigger than a cell: drawn from (x, z), covering w × d
      # cells, the rest blocked: centred, or from x and z on where w or d is
      # even (turned to face away from +z, rot: 2, back from them).
      def big(model, x, z, w, d, rot: 0)
        x0, z0 = [ [ x, w ], [ z, d ] ].map { |at, size| at - (rot == 2 ? size / 2 : (size - 1) / 2) }
        x0.upto(x0 + w - 1).each { |cx| z0.upto(z0 + d - 1).each { |cz| object("block", cx, cz) unless [ cx, cz ] == [ x, z ] } }
        object(model, x, z, rot:)
      end

      # A hall walked into (Hall): its edge cells blocked but for its door;
      # +back+ (the teacher's seat, the kitchen) in the middle of the back row
      # facing the door, and +rows+ (mats, cushions, dining tables) in every
      # other cell of the rows before it but the aisle. Its floor is ground:
      # floor tiles inside it, its doorway included. Each of its rows opens
      # onto +journeys+ (travel ways), if any.
      def hall(model, x, z, rot:, floor:, back: nil, rows: nil, journeys: nil)
        hall = Hall.of(model, x, z, rot)
        hall.floor.each { ground(floor, *it) }
        hall.walls.each { object("block", *it) }
        object(model, x, z, rot:)
        object(back, *hall.back, rot:) if back
        hall.seats.each { object(rows, *it, rot:, **(journeys ? { "travel" => journeys } : {})) } if rows
      end

      # +people+: [persona, x, z, rot].
      def npcs(people) = people.each { |id, x, z, rot| object("npc", x, z, rot:, "npc" => id) }

      def sign(x, z, text) = object("sign", x, z, "sign" => { "text" => text, "dynamic" => false })

      # A gate, with +needs+ (item keys).
      def portal(x, z, to:, label:, arrive:, needs: nil)
        @portals << { "x" => x, "z" => z, "to" => to, "label" => label, "arrive" => { "x" => arrive[0], "z" => arrive[1] }, **(needs ? { "needs" => needs } : {}) }
      end

      # +refuge+: true, or the slug of the map you wake on instead; +wake+: the cell.
      # +place+: its name in Pali, or as the map keeps it ({"text", "lang", "reading"}).
      def map_data(era:, place:, spawn:, region: Region::DEFAULT, refuge: false, wake: nil)
        place = { "text" => place, "lang" => "pi" } if place.is_a?(String)
        { "version" => 1, "era" => era, "region" => region, "place" => place, **(refuge ? { "refuge" => refuge } : {}), **(wake ? { "wake" => { "x" => wake[0], "z" => wake[1] } } : {}), "width" => WIDTH, "height" => HEIGHT,
          "spawn" => { "x" => spawn[0], "z" => spawn[1] }, "ground" => @ground.values, "objects" => @objects, "portals" => @portals }
      end
    end
  end
end
