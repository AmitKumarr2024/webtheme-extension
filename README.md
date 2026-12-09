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

## Load in Chrome

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Select **Load unpacked** and choose this project's `dist/` folder.
4. Open the **Webpage Bulb** popup from the toolbar to change the current site's mode.
5. Right-click the **Webpage Bulb** icon and choose **Options** to manage global and
   saved-site preferences.

## Permission justification

The extension requests `storage`, `activeTab`, `commands`, and `scripting`. Its content script
matches HTTP and HTTPS pages so saved per-site preferences can be applied
automatically at page start. It makes no network requests and collects or sends
no data. Chrome Web Store review of broad host access may be stricter.

The `scripting` permission is used only to apply user-authored CSS and custom
color rules through Chrome's user-origin CSS injection API, which works on
strict-CSP sites without relaxing their policies.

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

## Pro and local license demo

The Free plan supports the existing light, dark, auto, and off modes. Pro
Features are locally gated and include sepia/warmth, five theme presets,
best-effort custom colors, per-site custom CSS, and wider brightness/contrast
ranges. The options page includes a local mock license provider. In development,
the demo key `WEBPAGE-BULB-PRO` activates Pro; the development plan switch is
compiled out of production builds. This is not a secure license system:
client-side gating can be bypassed, and real enforcement requires server-side
license validation when a provider is added later.

Custom CSS is limited to 12 KB and blocks imports, external URLs, and executable
CSS constructs. It is injected with the Chrome scripting API at user origin,
which provides a safe CSP-compatible path on strict sites such as GitHub; site
styles can still conflict with it. Custom color overrides are best-effort and
may not replace site-specific backgrounds or text colors. Use **Reset to
preset** to discard manual color overrides and return to the selected preset's
values.

To regenerate the source-authored bulb PNG icons, run `npm run icons:generate`.
The split-light/dark bulb SVG is retained in `public/icons/`; the `sharp`
rasterizer is dev-only and is not included in extension output.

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
npm run build
npm audit
```

`npm run build` also checks that `dist/content.js` is one self-contained
classic script without module imports/exports or dynamic imports. The extension
has no backend or remote code.
