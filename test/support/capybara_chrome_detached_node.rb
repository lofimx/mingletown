# When Capybara touches an element that the page has just removed, Chrome
# sometimes answers with an inspector "UnknownError: Node with given id does not
# belong to the document" instead of a stale-element error. Capybara only
# retries stale-element errors, so the test fails instead of re-finding the
# element. Translate that one message into a StaleElementReferenceError on every
# public node method (visible?, visible_text, click, ...).
#
# The app avoids needless DOM rebuilds (see syncKeyed), but some removal is
# legitimate (e.g. a suggestion that no longer matches), so tests need this too.
module CapybaraChromeDetachedNodeFix
  DETACHED = "Node with given id does not belong to the document".freeze

  def self.translating(klass)
    Module.new do
      klass.public_instance_methods(false).each do |name|
        define_method(name) do |*args, **kwargs, &block|
          super(*args, **kwargs, &block)
        rescue Selenium::WebDriver::Error::UnknownError => e
          raise unless e.message.include?(DETACHED)

          raise Selenium::WebDriver::Error::StaleElementReferenceError, e.message
        end
      end
    end
  end
end

[ Capybara::Selenium::Node, Capybara::Selenium::ChromeNode ].each do |klass|
  klass.prepend(CapybaraChromeDetachedNodeFix.translating(klass))
end
