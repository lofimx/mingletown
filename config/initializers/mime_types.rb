# Serve Kenney's GLB models with their real type (public/ files go through Rack::Mime).
Rack::Mime::MIME_TYPES[".glb"] = "model/gltf-binary"
