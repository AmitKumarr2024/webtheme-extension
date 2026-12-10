# Webpage Bulb

Dark mode on or off per site, with optional global system-theme following.
Analysis and preferences stay private and local.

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
4. Open the **Webpage Bulb** popup and switch **Dark mode on this site** on or off.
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

## Theme analysis, behavior, and limitations

Settings are stored locally in a versioned `chrome.storage.local` schema. New
installs default to Off, so no page is changed until a site is opted in. Schema
v1/v2 settings migrate the previous implicit global Auto default to Off while
retaining explicit per-site settings and saved non-Auto global choices. The
page analyzer classifies visible DOM elements using semantic roles, context,
computed colors, and other visual signals, then generates a local theme map.
The scanner does not collect page text or transmit page content. The generic
renderer uses category-based CSS when analysis is sufficiently confident and a
conservative semantic fallback otherwise; it does not apply a global inversion
filter. YouTube continues to use its isolated compatibility adapter.

Color samples are parsed locally (hex, RGB(A), HSL(A), Lab/LCH, OKLab/OKLCH,
and supported `color(srgb)`, `color(srgb-linear)`, and `color(display-p3)` forms). Transparent
surfaces are composited against ancestor backgrounds and text contrast is
measured with WCAG relative luminance. The adaptive map uses separate page,
secondary, card, elevated, and input surfaces; accent controls retain their
hue while fill and labels are adjusted for contrast. Gradients,
background images, brand artwork, and uncertain elements are left unchanged.
The theme renderer preserves accent hues while adjusting their lightness for
readable labels. Hard-coded SVG icon fills are adapted without recoloring
detected logos. Deep Analysis also inspects pseudo-elements, shadows, outlines,
and color custom properties; no page text is included in diagnostics.

When dark mode is enabled, a fast initial pass applies immediately, then a
deeper scan of up to 5,000 elements runs in idle-time batches. A throttled
observer adapts to page changes only while dark mode is on and disconnects
when it is turned off. Open Shadow DOM is sampled with a limit; closed Shadow
DOM is inaccessible. The content script runs only in the top frame
(`all_frames: false`), so iframes are not themed. Images, logos, videos, and
canvas content are protected from recoloring; canvas and closed-shadow
contents cannot be reliably analyzed. Complex page styling may still require
manual adjustment.

The toolbar badge is maintained independently for each tab by the MV3 service
worker. It shows **ON** only after the content engine confirms its theme
stylesheet was attached and parsed; disabled, analyzing, unsupported, and
application-error states use separate badge colors. The popup reads and listens
to the same background status. This uses the existing Action and Tabs APIs and
does not add manifest permissions.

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

The internal Pro-capable channel retains light mode for dark sites,
sepia/warmth, five theme presets, best-effort custom colors, per-site custom
CSS, wider brightness/contrast ranges, and the local license demo for development. It is built with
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

The initial scan starts when the document body is available. Deep scans yield
during idle time, and adaptive work is limited to observed changes. Until
analysis is ready or when confidence is low, the engine uses conservative
semantic rules; unusual layouts, closed Shadow DOM, and embedded frames may not
be fully themed.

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
