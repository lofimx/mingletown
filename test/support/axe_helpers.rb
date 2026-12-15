# Automated accessibility checks with axe-core (npm devDependency `axe-core`).
#
# `assert_accessible` injects axe into the current page, runs it against the
# WCAG 2.0/2.1/2.2 A and AA rules, and fails with a readable list of violations.
# See doc/bort/accessibility.md for what we check and the accepted exceptions.
module AxeHelpers
  AXE_SOURCE = Rails.root.join("node_modules/axe-core/axe.min.js")
  WCAG_TAGS = %w[wcag2a wcag2aa wcag21a wcag21aa wcag22aa].freeze

  # Rules disabled everywhere, each with the reason. Keep this list short and reviewed.
  DISABLED_RULES = {}.freeze

  # within: CSS selector to scope the check (default: whole document).
  # skip: extra rule ids to disable for this call only (state the reason at the call site).
  def assert_accessible(within: nil, skip: [])
    violations = axe_violations(within:, skip:)
    assert violations.empty?, axe_report(violations)
  end

  def axe_violations(within: nil, skip: [])
    page.execute_script(axe_source) unless page.evaluate_script("typeof window.axe !== 'undefined'")
    rules = (DISABLED_RULES.keys + skip).to_h { |id| [ id, { enabled: false } ] }
    options = { runOnly: { type: "tag", values: WCAG_TAGS }, rules:, resultTypes: [ "violations" ] }
    page.evaluate_async_script(<<~JS, within, options)["violations"]
      const [context, options, done] = arguments;
      axe.run(context || document, options)
        .then((r) => done({ violations: r.violations.map((v) => ({
          id: v.id, impact: v.impact, help: v.help,
          nodes: v.nodes.map((n) => ({ target: n.target.join(" "), summary: n.failureSummary })) })) }))
        .catch((e) => done({ violations: [{ id: "axe-error", impact: "critical", help: String(e), nodes: [] }] }));
    JS
  end

  private

  def axe_source = @axe_source ||= File.read(AXE_SOURCE)

  def axe_report(violations)
    lines = [ "#{violations.size} accessibility violation(s) on #{page.current_path}:" ]
    violations.each do |v|
      lines << "  [#{v["impact"]}] #{v["id"]}: #{v["help"]}"
      v["nodes"].first(5).each do |n|
        lines << "    - #{n["target"]}"
        lines << "      #{n["summary"].to_s.gsub("\n", "\n      ")}" if n["summary"].present?
      end
    end
    lines.join("\n")
  end
end
