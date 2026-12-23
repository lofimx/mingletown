module Doom
  module Manage
    # Uploading a WAD to a space (kept with Active Storage), and deleting one
    # no map uses.
    class WadsController < BaseController
      def create
        file = params.dig(:wad, :file)
        return redirect_to doom_space_manage_root_path(space), alert: "Choose a WAD file to upload." unless file.respond_to?(:read)

        wad = Wad.from_upload(space, file, filename: file.original_filename, uploaded_by: current_username.display)
        if wad.save
          redirect_to doom_space_manage_root_path(space), notice: "#{wad.name} uploaded, with #{helpers.pluralize(wad.playable_maps.size, 'map')} you can use."
        else
          redirect_to doom_space_manage_root_path(space), alert: "Couldn't upload #{file.original_filename}: #{wad.errors.full_messages.to_sentence}"
        end
      end

      def destroy
        wad = space.wads.find(params[:id])
        using = space.maps.select { it.map_data["wad_id"] == wad.id }
        if using.any?
          return redirect_to doom_space_manage_root_path(space),
            alert: "#{wad.name} can't be deleted: #{using.map(&:name).to_sentence} #{using.one? ? 'uses' : 'use'} it (deleted maps count too)."
        end

        wad.destroy!
        redirect_to doom_space_manage_root_path(space), notice: "#{wad.name} deleted."
      end
    end
  end
end
