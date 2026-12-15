# Idempotent: creates the Kenney Mini starter map if it doesn't exist.
Kenneymini::Map.find_or_create_by!(slug: "plaza") do |map|
  map.name = "Plaza"
  map.video_mode = "proximity"
  map.map_data = Kenneymini::SeedMap.plaza
end
