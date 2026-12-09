# Permission justification

The manifest declares `storage`, `activeTab`, `commands`, and `scripting`.
There is no `tabs` permission or required `host_permissions` entry. The
extension declares `optional_host_permissions` for HTTP and HTTPS sites and
requests only the exact site's origins when a user enables Pro CSS/color/preset
styles.

| Permission / access                                       | Why it is requested                                                                                                                                                                                                    | What it is not used for                                                                                                                                                                                                     |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `storage`                                                 | Stores versioned appearance preferences and the local license/demo state in `chrome.storage.local`; temporary tab CSS bookkeeping uses `chrome.storage.session`.                                                       | No remote synchronization or transmission.                                                                                                                                                                                  |
| `activeTab`                                               | Lets the popup use the currently active tab's URL/title/favicon after the user opens the extension, and provides temporary access associated with the user gesture.                                                    | No background history access.                                                                                                                                                                                               |
| `commands`                                                | Registers the user-invoked keyboard shortcut that toggles the current site's stored mode.                                                                                                                              | No keyboard logging.                                                                                                                                                                                                        |
| `scripting`                                               | Inserts and removes sanitized, user-authored CSS at Chrome's user style origin, including on strict-CSP pages.                                                                                                         | No JavaScript is injected or executed.                                                                                                                                                                                      |
| `content_scripts.matches` (`http://*/*`, `https://*/*`)   | Runs the small theme content script at `document_start` so saved site preferences apply automatically on ordinary web pages. This broad access is core to the extension's single purpose.                              | No access to browser-internal pages, Chrome Web Store pages, or PDF viewer pages; no requests or page data are collected.                                                                                                   |
| `optional_host_permissions` (`http://*/*`, `https://*/*`) | Declares origins that can be requested for `scripting.insertCSS`. When a user saves a preset, custom color, or custom CSS, the popup or Options page requests only `http://<that-host>/*` and `https://<that-host>/*`. | These optional origins are not granted at installation or requested for ordinary filter modes. A denied request leaves newly edited style data unsaved; imported styles remain stored but inactive until access is granted. |

The broad HTTP/HTTPS match patterns are declared in `content_scripts.matches`
rather than as a required `host_permissions` entry. Chrome can still show a
site-access warning and may apply stricter Chrome Web Store review. The separate
optional patterns exist because Chromium denied `scripting.insertCSS` for
automatically loaded pages without granted host access during local E2E
verification. Once the user grants access to a site, CSS is reapplied on
navigation and settings changes without opening the popup. Custom CSS is only
processed as CSS and is limited and sanitized before injection.

The content script is top-frame-only (`all_frames: false`); nested frames are
not themed. Users can restrict the extension's site access in Chrome, but
automatic theming will then be unavailable on restricted sites.
