# Universal Website Appearance Customizer

A Manifest V3 Chrome extension for applying dark, light, or automatic
appearance settings per website.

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
4. Open the extension popup from the toolbar to change the current site's mode.
5. Right-click the extension icon and choose **Options** to manage global and
   saved-site preferences.

## Permission justification

The extension requests `storage`, `activeTab`, and `commands`. Its content script
matches HTTP and HTTPS pages so saved per-site preferences can be applied
automatically at page start. It makes no network requests and collects or sends
no data. Chrome Web Store review of broad host access may be stricter.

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
does not use a mutation observer. Dark and dark-preference auto modes apply
early, then correct after detection; an already-dark page can be inverted
briefly. Light mode must wait for detection before correcting a dark page, so
some pages may still show a brief unthemed flash.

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
requests; there is no analytics, Pro feature, or payment code.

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
