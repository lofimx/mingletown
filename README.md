# Mingle Town

[mingle.town](https://mingle.town) hosts Gather-Town-style shared worlds. You pick a name, choose a world, and hang out with whoever else is there.

The first world is **Kenney Mini**: a small 3D town built from Kenney's CC0 [Mini packs](https://kenney.nl/assets/series:Mini). It lives at `/kenneymini`. The second, **Kenney Tiny**, is a 2D pixel-art world built from all seven of Kenney's CC0 [Tiny packs](https://kenney.nl/assets/series:Tiny) (Town, Dungeon, Battle, Ski, Farm, Factory, City), at `/kenneytiny`. Both worlds have spaces, a map editor, chat and video calls; each keeps its own tables, so either could be lifted out on its own.

## Tech Stack

- **Backend:** Rails 8.1, PostgreSQL, Action Cable, Solid Cache/Queue/Cable, Kamal
- **Frontend:** object-oriented TypeScript, Vite (vite_rails), Three.js (Kenney Mini only)
- **Tests:** Minitest (models, integration, channels), Vitest (frontend core), Capybara + Playwright's headless Chromium (acceptance)

## Running Locally

Requires Ruby (see `.ruby-version`), Node 24, PostgreSQL (your user must be able to create databases) and, for acceptance tests, Playwright's Chromium (`npx playwright install chromium` after `npm install`).

```bash
bundle install
npm install
bin/rails db:prepare mingletown:seed   # creates databases, then each world's town (Plaza, Town Square, ...)
bin/dev                        # http://localhost:3000
```

Each world's town is seeded by `bin/rails mingletown:seed` (also `db:seed`), which deploys run after `db:prepare` (`bin/docker-entrypoint`). It only adds what's missing, so it's safe to run every time; nothing is seeded by visiting a page.

`bin/dev` builds the frontend on demand. For hot reloading, also run `bin/vite dev` in a second terminal.

To try multiplayer on one machine, open a second browser (or a private window) and log in with a different name.

Kenney Mini has two maps: **Plaza** (click a player, or "Call" in the player list, to start a video call) and the **Meeting Room** (everyone inside is in one call, max 6). Walk through the gate, or click its floating label, to move between them. Camera and microphone need `localhost` or HTTPS.

Chat (the speech-bubble button, top right) has rooms for everyone, your current map, direct messages (`+ New message`, then `@name`), and each call. Type `@` to mention someone.

Accessibility: Mingle Town aims for WCAG 2.2 AA. In the world, the arrow keys walk (W/A/S/D too, unless you switch them off in the menu), the menu's **Go to …** list takes you through portals, and screen readers hear who arrives, leaves and calls.

### Kenney Mini assets

The runtime models are committed under `public/kenneymini/assets/` (~12 MB). To re-import them, download the seven Mini zips by hand (kenney.nl blocks scripted downloads) and run:

```bash
script/kenneymini/import_assets.sh ~/Downloads
```

### Kenney Tiny assets

Each Tiny pack's sprite sheet is committed under `public/kenneytiny/assets/<pack>/` (~116 KB for all seven). To re-import them, download the zips from kenney.nl by hand, or let the script fetch them:

```bash
script/kenneytiny/import_assets.sh --fetch ~/Downloads   # or without --fetch, for zips you downloaded
```

The map editor's palette (names, ground tiles, walkable objects and multi-tile stamps) is hand-written in `app/models/kenneytiny/catalogue.yml`. Any tile on any sheet can still be placed from the editor's "Whole sheet" view.

### The language-learning world's storyboard

[doc/storyboard.md](doc/storyboard.md) tells every quest and everything great to win, for people to read and edit. `bin/rails pali:storyboard` lists where it and the game disagree; the tests want none.

## Tests and Checks

```bash
bin/rails test            # models, integration, channels
bin/rails test:system     # acceptance: Playwright's headless Chromium drives Mingle Town and both worlds (incl. axe-core accessibility checks)
npx vitest run            # frontend functional core
npx tsc -p .              # typecheck
bin/rubocop -a            # lint
bin/brakeman --no-pager   # security scan
npm audit --omit=dev
```

## Layout

| What | Where |
|------|-------|
| Mingle Town shell (login, world picker, settings) | `app/controllers/{home,sessions,settings}_controller.rb`, `app/frontend/mingletown/` |
| Shared frontend framework | `app/frontend/framework/` (`chat/`, `video/`, `editor/`, `grid/`, `media/`, `ui/`, ...) |
| Shared backend framework | `app/models/framework/`, `app/channels/framework/` (concerns each world's classes include) |
| Kenney Mini backend (`km_*` tables) | `app/{models,controllers,channels}/kenneymini/` |
| Kenney Mini frontend | `app/frontend/kenneymini/` (`core/` is pure and unit-tested) |
| Kenney Mini assets | `public/kenneymini/assets/` |
| Kenney Tiny (2D, `kt_*` tables) | `app/{models,controllers,channels}/kenneytiny/`, `app/frontend/kenneytiny/` (`core/` and `editor/core/` are pure), `public/kenneytiny/assets/` |

## Admins

Claimed names can add an optional email address in Settings, used only for "Forgot your password?" links. Production sends mail through Resend's SMTP from `no-reply@mail.mingle.town` (credentials `resend_api_key`); in development, mail is written to `tmp/mails/`.

Admins are claimed names (with a password) flagged by a rake task:

```bash
bin/rails mingletown:admin[name]
```

## Spaces and moderators

Anyone with a claimed name (a password) can create up to 3 **spaces** in each world (`/kenneymini` or `/kenneytiny`, "Create a space"): public, unlisted, or private (members only, or password). The creator is its **Space moderator**: they edit its maps, change its settings and add or remove moderators and members.

**World moderators** moderate every space in their world, including its town (Kenney Mini's Plaza and Meeting Room; Kenney Tiny's Town Square and Dungeon). Each world has its own World moderators. Only claimed names can be moderators, and they must be logged in with their password. Admins aren't moderators unless granted, but they can see and take down any space at `/admin`.

```bash
bin/rails kenneymini:moderator[name]     # grant World moderator in Kenney Mini
bin/rails kenneymini:unmoderator[name]   # revoke
bin/rails kenneytiny:moderator[name]     # the same for Kenney Tiny
bin/rails kenneytiny:unmoderator[name]
```

## License

`AGPL-3.0`

