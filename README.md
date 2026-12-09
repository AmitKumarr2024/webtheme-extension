# Universal Website Appearance Customizer

A Manifest V3 Chrome extension scaffold. It currently contains placeholder
pages and scripts only; appearance behavior and per-site preferences are not
implemented.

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
4. Open the extension popup from the toolbar to see the placeholder UI.

The manifest requests only `storage` and `activeTab`. The placeholder content
script is restricted to localhost URLs; broad website access (including
`<all_urls>`) is intentionally not requested in this phase.

## Checks

```sh
npm run typecheck
npm run lint
npm run test
```

## Phase 1 scope

This scaffold does not store preferences, change page appearance, make network
requests, or include analytics or a backend.
