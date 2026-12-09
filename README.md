# Webpage Bulb

Dark mode, light mode and custom themes for any website. Per-site settings,
private and local.

## Requirements

- Node.js and npm
- Google Chrome

## Setup and build

```sh
npm install
npm run dev
```

`npm run dev` continuously builds the extension into `dist/`. For a one-time
production build, run:

```sh
npm run build
```

`npm run build` (or `npm run build:pro`) builds the internal Pro-capable
channel. For the first Chrome Web Store release, use `npm run build:free` or
`npm run package:release`. The free build has no license UI or Pro controls,
ignores stored Pro-only settings, and removes `scripting` and optional host
permissions from its generated manifest. The submitted ZIP is always built
from the free channel.

## Marketing website

The standalone marketing site lives in `website/` and builds independently of
the extension:

```sh
npm run dev:site
npm run build:site
npm run preview:site
npm run test:site
```

Its production output is `site-dist/`; it does not change the extension's
`dist/` output. The site currently presents Pro prices as planned only: there
is no checkout, paid subscription, or activation flow. The Chrome Web Store
listing, support email, and canonical website domain still need to be configured
before launch.

## Load in Chrome

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Select **Load unpacked** and choose this project's `dist/` folder.
4. Open the **Webpage Bulb** popup from the toolbar to change the current site's mode.
5. Right-click the **Webpage Bulb** icon and choose **Options** to manage global and
   saved-site preferences.

## Permission justification

The free-only release manifest requests `storage`, `activeTab`, and `commands`.
Its content script matches HTTP and HTTPS pages so saved appearance preferences
can apply automatically at page start. Chrome may treat these broad content
script match patterns as broad site access and review them more strictly. The
free build does not request `scripting`, optional host permissions, or site
access for CSS injection.

The internal Pro-capable build also declares `scripting` and optional HTTP/HTTPS
host patterns. It asks for exact-site access only when a user saves Pro CSS or
custom styles. That channel is not used for the first Store submission. Neither
channel makes network requests or collects or sends browsing data.

The content script runs only in the top frame (`all_frames: false`) to avoid
double-inverting nested frames. Iframes are not themed in this phase.

## Theme behavior and limitations

Settings are stored locally in a versioned `chrome.storage.local` schema. The
filter engine uses CSS inversion and hue rotation rather than rewriting site
styles. It re-inverts images, video, canvas, and elements with inline background
images. Nested elements inside a re-inverted inline-background element may be
affected, and filter stacking can change fixed-position or composited content.

Dark-page detection is a luminance heuristic based on computed body/html
background colors after `DOMContentLoaded`; gradients, images, and later
single-page-app background changes can make the result inaccurate. The engine
does not use a mutation observer. Dark and dark-preference auto modes apply early, then correct after detection;
an already-dark page can be inverted briefly. Light mode must wait for
detection before correcting a dark page, so some pages may still show a brief
unthemed flash.

Press **Alt+Shift+D** to toggle the current HTTP(S) site's stored mode between
dark and off. Chrome may require assigning this shortcut at
`chrome://extensions/shortcuts`.

The popup uses only the active tab information available after it is opened.
Browser-protected pages, the Web Store, PDF viewers, and file URLs show an
unsupported-page message. Site settings can be searched, reset individually,
exported as JSON, imported through schema validation/sanitization, or cleared
with in-page confirmation. The options page shows the extension version and
privacy statement.

All visible UI text comes from the English Chrome locale. Inter is bundled
locally; icons are bundled from tree-shaken Lucide imports. The popup displays
only the active tab's browser-provided favicon. No extension code makes network
requests. There is no analytics, backend, payment provider, or remote license
validation.

## Internal Pro-capable build (not for the first Store submission)

The internal Pro-capable channel retains sepia/warmth, five theme presets,
best-effort custom colors, per-site custom CSS, wider brightness/contrast
ranges, and the local license demo for development. It is built with
`npm run build:pro`; it is not the first Store release. This is not a secure
license system: client-side gating can be bypassed, and real enforcement would
require server-side license validation.

Custom CSS is limited to 12 KB and blocks imports, external URLs, and executable
CSS constructs. It is injected with the Chrome scripting API at user origin,
which provides a safe CSP-compatible path on strict sites such as GitHub; site
styles can still conflict with it. Custom color overrides are best-effort and
may not replace site-specific backgrounds or text colors. Use **Reset to
preset** to discard manual color overrides and return to the selected preset's
values.

`public/icons/Icon.png` is the main brand source used by the manifest, toolbar
action, popup, and options page. Run `npm run icons:generate` to recreate the
16/32/48/128 px PNG variants; the `sharp` rasterizer is dev-only and is not
included in extension output.

Dark mode is applied early at `document_start`, then corrected after
`DOMContentLoaded` if dark-page detection finds the site is already dark. An
already-dark page can therefore be inverted briefly before correction. Light
mode on an already-dark page waits for detection and may show a brief unthemed
flash.

## Checks

```sh
npm run typecheck
npm run lint
npm run test
npx playwright install chromium
npm run test:e2e
npm run build
npm run build:free
npm audit
npm run package:release
```

Both production channels check that `dist/content.js` is one self-contained
classic script without module imports/exports or dynamic imports. The free
channel also fails the build if its output contains local mock license code,
the demo key, Pro UI copy, or site CSS permission/injection code.

`npm run test:e2e` builds a development test extension into `dist/` and launches
headed Chromium with local-only fixtures. Extensions are not reliably available
in the old headless shell; Linux CI needs a display server such as Xvfb. The
E2E build grants host access only to the local `127.0.0.1` fixture origin. Run
`npm run build:free` before loading `dist/` for Store review; `package:release`
also builds the free channel before zipping.

`npm run screenshots:store` builds the free channel and generates three fixture screenshots at the
Chrome Web Store's 1280 x 800 px size in `docs/store/screenshots/`.
`npm run package:release` creates and verifies
`release/webpage-bulb-<manifest version>.zip`. Before each submission, bump the
`version` in `public/manifest.json`; keep `package.json`'s version in sync when
maintaining package metadata.
