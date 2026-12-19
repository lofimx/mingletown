# A redirect target that stays on this site (pure). Remembered destinations
# come from request.fullpath, but they're checked anyway before redirecting.
module LocalPath
  # Whether +path+ is a path on this site ("/…", not "//host" or "/\host",
  # which browsers treat as another site) that starts with +prefix+.
  def self.under?(path, prefix)
    path.is_a?(String) && path.match?(%r{\A/(?![/\\])[^\x00-\x20\\]*\z}) && path.start_with?(prefix)
  end
end
