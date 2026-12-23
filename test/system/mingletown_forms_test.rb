require "application_system_test_case"

# Form fields fit their forms (WCAG 1.4.10 Reflow). Rails turns +maxlength+ into
# a matching +size+, which once made the settings email field 1562px wide.
# Mingle Town's account forms (.mt-form) also give every text-like field the
# same look and width as their password fields.
class MingletownFormsTest < ApplicationSystemTestCase
  include KenneyminiSystemHelpers
  include AxeHelpers

  PHONE = [ 320, 700 ].freeze
  DESKTOP = [ 1280, 800 ].freeze

  teardown { page.current_window.resize_to(*DESKTOP) }

  test "the email field matches the password fields and stays inside the card" do
    bea = User.create!(username: "Bea", password: "hunter2hunter2", email: "bea@example.com")
    log_in_as "Bea", password: "hunter2hunter2"
    assert_selector "h1", text: "Choose a world"

    [ DESKTOP, PHONE ].each do |size|
      page.current_window.resize_to(*size)
      [ settings_path, new_password_reset_path, edit_password_reset_path(bea.password_reset_token) ].each do |path|
        visit path
        assert_selector ".mt-form input"
        assert_empty form_field_problems, "on #{path} at #{size.join('×')}"
      end
    end
  end

  test "Kenney Mini's space forms keep long fields (the space password, maxlength 72) inside the form" do
    make_space "lounge", creator: "Owner"
    log_in_as "Owner", password: "hunter2hunter2"
    assert_selector "h1", text: "Choose a world"

    [ DESKTOP, PHONE ].each do |size|
      page.current_window.resize_to(*size)
      [ new_kenneymini_space_path, kenneymini_space_settings_path("lounge") ].each do |path|
        visit path
        assert_selector ".km-form input[type=password]", visible: :all
        assert_empty form_field_problems(".km-form"), "on #{path} at #{size.join('×')}"
      end
    end
  end

  test "password fields have a show/hide toggle that starts hidden and controls only its own field" do
    town
    User.create!(username: "Bea", password: "hunter2hunter2")
    visit root_path
    fill_in "Name", with: "Bea"
    field = find_field("Password") # shows once the name turns out to be claimed
    fill_in "Password", with: "hunter2hunter2"
    assert_equal "password", field[:type]
    click_on "Show password"
    assert_equal "text", field[:type]
    click_on "Hide password"
    assert_equal "password", field[:type]
    click_on "Show password"
    click_on "Enter"
    assert_current_path "/kenneymini/spaces/town/maps/welcome" # sending a shown password still logs in (a new name lands here)

    visit settings_path
    new_password = find_field("New password (8+ characters)")
    within(new_password.find(:xpath, "..")) { click_on "Show password" }
    assert_equal "text", new_password[:type]
    assert_equal "password", find_field("Confirm password")[:type]
    emulate_media("dark")
    assert_accessible
  end

  test "space forms show who gets in only for Private, and the password only for a password space" do
    make_space "lounge", creator: "Owner"
    log_in_as "Owner", password: "hunter2hunter2"
    assert_selector "h1", text: "Choose a world"

    [ new_kenneymini_space_path, new_kenneytiny_space_path ].each do |path|
      visit path
      assert_no_selector "legend", text: "If private, who gets in"
      assert_no_field "Password"
      choose "Private", allow_label_click: true
      assert_selector "legend", text: "If private, who gets in"
      assert_no_field "Password"
      choose "Anyone with the password", allow_label_click: true
      assert_field "Password", type: "password"
      assert_accessible
      choose "Public", allow_label_click: true
      assert_no_field "Password"

      # A password space with no password comes back with the field showing.
      fill_in "Name", with: "Secret Club"
      fill_in "Address (lowercase letters, digits and dashes)", with: "secret-club"
      choose "Private", allow_label_click: true
      choose "Anyone with the password", allow_label_click: true
      click_on "Create space"
      assert_selector "[role=alert]", text: /Password is needed/
      assert_field "Password", type: "password"
      choose "Members only", allow_label_click: true
      assert_field "Password", type: "password"
    end
  end

  private
    # Text-like inputs that poke out of their form (or the viewport), and on
    # Mingle Town's forms, any that are sized or styled unlike the password fields.
    def form_field_problems(form = ".mt-form")
      evaluate_script(<<~JS)
        (() => {
          const problems = [];
          const fields = [...document.querySelectorAll(#{"#{form} input".to_json})]
            .filter((i) => !["submit", "hidden", "checkbox", "radio"].includes(i.type))
            .filter((i) => i.getClientRects().length > 0);
          const reference = fields.find((i) => i.type === "password") || fields[0];
          const look = (i) => { const s = getComputedStyle(i); return [s.borderRadius, s.paddingLeft, s.borderTopColor].join(" "); };
          for (const input of fields) {
            const box = input.getBoundingClientRect();
            const edge = Math.min(input.form.getBoundingClientRect().right, document.documentElement.clientWidth);
            const name = `${input.type} ${input.name}`;
            if (box.right > edge + 0.5) problems.push(`${name} overflows by ${Math.round(box.right - edge)}px`);
            if (#{(form == ".mt-form").to_json}) {
              const width = reference.getBoundingClientRect().width;
              if (Math.abs(box.width - width) > 0.5) problems.push(`${name} is ${Math.round(box.width)}px wide, not ${Math.round(width)}px`);
              if (look(input) !== look(reference)) problems.push(`${name} isn't styled like the password fields`);
            }
          }
          return problems;
        })()
      JS
    end
end
