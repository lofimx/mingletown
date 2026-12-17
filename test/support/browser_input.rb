# Keyboard, mouse, touch and media emulation, through Playwright's page.
#
# Capybara's DSL covers clicking and typing into elements; these are for input
# that isn't aimed at one element: keys to whatever has focus, held keys,
# chords, points on a canvas, touch, and colour-scheme emulation.
#
# Keys are Capybara-style: symbols (:arrow_right, :escape, :shift) or strings ("d").
module BrowserInput
  # Presses and releases each key in turn, sent to the focused element.
  def press(*keys) = playwright { |pw| keys.each { pw.keyboard.press(key_name(it)) } }

  def key_down(key) = playwright { it.keyboard.down(key_name(key)) }

  def key_up(key) = playwright { it.keyboard.up(key_name(key)) }

  # e.g. chord(:control, "z") for Ctrl+Z.
  def chord(modifier, key) = playwright { it.keyboard.press("#{key_name(modifier)}+#{key_name(key)}") }

  # Offsets are from the element's centre.
  def click_at(element, dx: 0, dy: 0)
    x, y = point_in(element, dx, dy)
    playwright { it.mouse.click(x, y) }
  end

  # Presses at the element's centre, moves by (dx, dy) in two steps, and releases.
  def drag_on(element, dx: 0, dy: 0)
    x, y = point_in(element, 0, 0)
    playwright do |pw|
      pw.mouse.move(x, y)
      pw.mouse.down
      pw.mouse.move(x + (dx / 2), y + (dy / 2))
      pw.mouse.move(x + dx, y + dy)
      pw.mouse.up
    end
  end

  # A one-finger tap; offsets are from the element's centre.
  def tap_at(element, dx: 0, dy: 0)
    touch(point_in(element, dx, dy))
  end

  # A one-finger drag from the element's centre, by (dx, dy) in two steps.
  def swipe_on(element, dx: 0, dy: 0)
    x, y = point_in(element, 0, 0)
    touch([ x, y ], [ x + (dx / 2), y + (dy / 2) ], [ x + dx, y + dy ])
  end

  def emulate_media(scheme)
    # Reduced motion: no mid-fade colours for axe to measure.
    playwright { it.emulate_media(colorScheme: scheme, reducedMotion: "reduce") }
  end

  private

  def playwright(&) = page.driver.with_playwright_page(&)

  def key_name(key) = key.is_a?(Symbol) ? key.to_s.camelize : key

  def point_in(element, dx, dy)
    box = element.native.bounding_box
    [ box["x"] + (box["width"] / 2) + dx, box["y"] + (box["height"] / 2) + dy ]
  end

  # Touches down at the first point, moves through the rest, and lifts. Playwright's
  # touchscreen only taps, so this goes through Chrome's DevTools protocol, which
  # fires pointer events with pointerType "touch".
  def touch(start, *moves)
    playwright do |pw|
      cdp = pw.context.new_cdp_session(pw)
      dispatch = ->(type, points) { cdp.send_message("Input.dispatchTouchEvent", params: { type:, touchPoints: points }) }
      dispatch.("touchStart", [ { x: start[0], y: start[1] } ])
      moves.each { |x, y| dispatch.("touchMove", [ { x:, y: } ]) }
      dispatch.("touchEnd", [])
    ensure
      cdp&.detach
    end
  end
end
