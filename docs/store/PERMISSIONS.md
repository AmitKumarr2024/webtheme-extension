# Permission justification — free-only Store release

The submitted free-only manifest declares exactly these `permissions`:
`storage`, `activeTab`, and `commands`. It declares no `scripting`,
`host_permissions`, or `optional_host_permissions` entry. Submit the archive
from `npm run package:release`; the source manifest contains additional access
for the separate internal Pro-capable build.

| Permission / access                                     | Why it is requested                                                                                                                                                  | What it is not used for                                                                                            |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `storage`                                               | Stores versioned appearance settings and per-site preferences in `chrome.storage.local`.                                                                             | No remote synchronization or transmission.                                                                         |
| `activeTab`                                             | Lets the popup read the active tab's URL/title/favicon after the user opens it, for the current-site display.                                                        | No background browsing-history access.                                                                             |
| `commands`                                              | Registers the user-invoked shortcut that toggles the current site's stored mode.                                                                                     | No keyboard logging.                                                                                               |
| `content_scripts.matches` (`http://*/*`, `https://*/*`) | Runs the small theme content script at `document_start` so saved preferences apply automatically on ordinary HTTP/HTTPS pages. This broad access is core to purpose. | No access to browser-internal pages, Web Store pages, or PDF viewer pages; no requests or page data are collected. |

The broad HTTP/HTTPS patterns are declared in `content_scripts.matches` to
support automatic per-site appearance settings. Chrome may show a site-access
warning and may apply stricter Web Store review. The free channel does not
inject custom CSS, request optional host access, access `chrome.scripting`, or
read license state. Imported Pro-only settings are retained only as local data
and are ignored by this build.

The content script is top-frame-only (`all_frames: false`); nested frames are
not themed. Users can restrict the extension's site access in Chrome, but
automatic theming will then be unavailable on restricted sites.

## Separate internal Pro-capable build

The non-Store `build:pro` channel retains `scripting` and optional HTTP/HTTPS
host patterns to support user-authored CSS. It requests exact-site host access
only after a user action. Those permissions are absent from the free-only
submission artifact.
