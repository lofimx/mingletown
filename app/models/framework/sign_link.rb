module Framework
  # A sign's optional link (set in the map editor): its text and a page on
  # this site, never another site. Pure.
  module SignLink
    MAX_LABEL = 40
    MAX_PATH = 200

    Invalid = Data.define(:message)

    # nil (no link: both blank), {"label", "path"}, or Invalid (why not).
    def self.clean(raw)
      return nil unless raw.is_a?(Hash)

      label, path = raw["label"].to_s.strip, raw["path"].to_s.strip
      return nil if label.empty? && path.empty?
      return Invalid.new("needs link text (up to #{MAX_LABEL} characters) for its link") unless label.length.between?(1, MAX_LABEL)
      return Invalid.new("can only link to a page on this site (an address starting with /)") unless path.length <= MAX_PATH && LocalPath.under?(path, "/")

      { "label" => label, "path" => path }
    end
  end
end
