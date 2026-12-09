# Chrome Web Store listing draft

## Product details

- **Name:** Webpage Bulb
- **Short description (95 characters):** Dark mode, light mode and custom themes for any website. Per-site settings, private and local.
- **Suggested category:** Productivity
- **Language:** English
- **Single purpose:** Let users customize the visual appearance of websites and save appearance preferences per site.

## Detailed description

Webpage Bulb lets you choose Dark, Light, Auto, or Off appearance modes for
websites and keep preferences for individual sites. You can also adjust
brightness and contrast.

The extension applies CSS filters to the current page; it does not rewrite a
website's own theme. Some pages, embedded content, canvases, or complex layouts
may not display as expected. Browser-protected pages and PDF viewer pages are
not supported.

Settings stay in Chrome's local extension storage. The extension does not
collect analytics, make network requests, or send browsing or settings data to a
server. This free release has no license-key field, upgrade controls, payment
flow, or online license activation.

The free release requests storage for local preferences, active-tab access for
the popup's current-site display, and commands for its keyboard shortcut. It
does not request the scripting permission or optional site access for custom
CSS.

## Listing assets

The current Chrome Web Store requirements list a **128 x 128 px PNG store icon**
and at least one screenshot. For screenshots, use **1280 x 800 px** (or the
accepted alternative **640 x 400 px**); the listing accepts up to five.
Screenshots should have square corners and no padding.

The extension package already contains `public/icons/icon128.png`. Generated
fixture screenshots are written to `docs/store/screenshots/` at 1280 x 800 px.

Optional promotional assets:

- Small promotional tile: PNG or JPEG, **440 x 280 px**.
- Marquee promotional tile: PNG or JPEG, **1400 x 560 px**.
- Promotional video: optional YouTube link.

The Chrome Web Store image guidance also recommends artwork occupying about
96 x 96 px inside the 128 x 128 store icon, with 16 px transparent padding on
each side. Verify the artwork against this guidance before submission.

Requirements were checked against the official documentation on 2026-12-09:

- [Store listing fields and graphic asset requirements](https://developer.chrome.com/docs/webstore/cws-dashboard-listing)
- [Chrome Web Store image and icon guidance](https://developer.chrome.com/docs/webstore/images)
