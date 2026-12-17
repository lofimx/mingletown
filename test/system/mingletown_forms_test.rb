require "application_system_test_case"

# Form fields fit their forms (WCAG 1.4.10 Reflow). Rails turns +maxlength+ into
# a matching +size+, which once made the settings email field 1562px wide.
# Mingle Town's account forms (.mt-form) also give every text-like field the
# same look and width as their password fields.
class MingletownFormsTest < ApplicationSystemTestCase
  include KenneyminiSystemHelpers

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
