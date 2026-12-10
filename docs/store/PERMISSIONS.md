# Permission justification — free release

The packaged free manifest declares exactly these three permissions:

| Permission  | Why it is needed                                                             |
| ----------- | ---------------------------------------------------------------------------- |
| `storage`   | Saves appearance settings and per-site choices in `chrome.storage.local`.    |
| `activeTab` | Lets the popup read the active tab's site details after the user opens it.   |
| `commands`  | Registers the keyboard shortcut that toggles dark mode for the current site. |

The content script matches `http://*/*` and `https://*/*` at `document_start`.
This broad host access is needed so saved preferences can be applied
automatically on sites the user has turned on. The content script does not
change a site's appearance while its per-site setting is off. Chrome may show
a site-access warning.

The content script is top-frame-only (`all_frames: false`); nested frames are
not themed. Users can restrict the extension's site access in Chrome, but
automatic theming will then be unavailable on restricted sites.
