# Compatibility matrix

The automated checks use local fixtures only; they do not visit the real sites
listed below. Fixture results are pre-filled. Use the blank manual rows to
record actual Chrome results, Chrome version, and any site-specific notes.

| Site / type                     | Dark mode result                                                                           | Media preserved                         | Known issue                                                                    | Status            |
| ------------------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------- | ------------------------------------------------------------------------------ | ----------------- |
| Automated: light static page    | Light page is inverted in Dark mode                                                        | Media elements are re-inverted          | CSS filters change compositing and fixed-position content                      | Automated fixture |
| Automated: already-dark page    | No inversion remains after dark-page detection                                             | Not applicable                          | A brief early inversion can occur before detection                             | Automated fixture |
| Automated: media page           | Root filter applies; images, video, canvas, and inline-background elements are re-inverted | Selectors and computed filters verified | Canvas rendering, complex backgrounds, and nested children may differ visually | Automated fixture |
| Automated: dynamic page         | Root filter also affects elements inserted after load                                      | Not applicable                          | No observer repairs site changes to the root or background                     | Automated fixture |
| Automated: strict-CSP page      | Pro custom CSS applies using Chrome's user-origin CSS injection                            | Not applicable                          | Pro settings require local Pro entitlement                                     | Automated fixture |
| Google Search (search)          |                                                                                            |                                         |                                                                                |                   |
| Bing Search (search)            |                                                                                            |                                         |                                                                                |                   |
| Wikipedia (docs / wiki)         |                                                                                            |                                         |                                                                                |                   |
| GitHub (code hosting)           |                                                                                            |                                         |                                                                                |                   |
| YouTube (video)                 |                                                                                            |                                         |                                                                                |                   |
| Reddit (social feed)            |                                                                                            |                                         |                                                                                |                   |
| Instagram (social feed)         |                                                                                            |                                         |                                                                                |                   |
| X (social feed)                 |                                                                                            |                                         |                                                                                |                   |
| LinkedIn (social / web app)     |                                                                                            |                                         |                                                                                |                   |
| Gmail (email web app)           |                                                                                            |                                         |                                                                                |                   |
| Outlook Web (email web app)     |                                                                                            |                                         |                                                                                |                   |
| Amazon (e-commerce)             |                                                                                            |                                         |                                                                                |                   |
| eBay (e-commerce)               |                                                                                            |                                         |                                                                                |                   |
| Shopify storefront (e-commerce) |                                                                                            |                                         |                                                                                |                   |
| BBC News (news)                 |                                                                                            |                                         |                                                                                |                   |
| CNN (news)                      |                                                                                            |                                         |                                                                                |                   |
| Google Docs (document editor)   |                                                                                            |                                         |                                                                                |                   |
| Notion (document / SPA)         |                                                                                            |                                         |                                                                                |                   |
| Jira (project-management SPA)   |                                                                                            |                                         |                                                                                |                   |
| Figma (canvas-heavy app)        |                                                                                            |                                         |                                                                                |                   |
| Google Maps (canvas / map)      |                                                                                            |                                         |                                                                                |                   |
| Chrome PDF viewer (PDF)         |                                                                                            |                                         |                                                                                |                   |
| High-volume image gallery       |                                                                                            |                                         |                                                                                |                   |
| Single-page dashboard (SPA)     |                                                                                            |                                         |                                                                                |                   |

## Known limitations

- The content script runs in the top frame only. Iframes are not themed.
- Shadow DOM internals may not inherit or respond to the page-level filter as
  expected.
- Canvas pixels are not rewritten. CSS can filter the canvas element, but
  composited canvas/WebGL output can still look different or lose detail.
- External stylesheet background images are not individually re-inverted; only
  media elements and elements with inline `background-image` are selected.
- Filter stacking, blending, fixed-position elements, and nested children inside
  re-inverted inline-background elements can cause visual artifacts.
- Dark-page detection samples computed `html` and `body` background colors. It
  is a heuristic and can misclassify pages whose appearance comes from images,
  gradients, or later SPA updates.
- Dark mode is applied early to reduce the white flash, then corrected after
  `DOMContentLoaded`. An already-dark page can be inverted briefly; Light mode
  on a dark page may show a brief unthemed flash.
- The engine does not poll and does not use a `MutationObserver`; page
  background changes after initial detection are not re-evaluated automatically.
