module Framework
  # A note visitors left on a dynamic sign: on map +map+, cell x, z. The
  # newest note on a cell is what the sign says under its own text; older
  # ones are its history. Clearing adds a blank note, so nothing is lost
  # and moderators can put any note back. Included by each world's SignNote.
  module SignNoteRecord
    extend ActiveSupport::Concern

    included do
      belongs_to :map, class_name: "#{module_parent}::Map"
      scope :on, ->(map, x, z) { where(map_id: map.id, x: x, z: z).order(id: :desc) }
    end

    def blank? = text.blank?

    def as_wire = { id: id, text: text, author: author, at: (created_at.to_f * 1000).round }
  end
end
