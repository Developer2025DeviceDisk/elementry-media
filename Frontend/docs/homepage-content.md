# Managed website content

The storefront no longer imports hardcoded catalog metadata, brands, categories, blog articles, company copy or video lists. It reads `GET /content?version=2` and the catalog/page/article APIs. The original content is archived in `Backend/content/site-content.json` and imported into MongoDB once. See [admin controls](../../docs/admin-panel-status.md).

The homepage keeps the teal/navy theme, shared hero frame and automatic crossfades. Autoplay and its interval are settings. Hover/focus does not stop banner changes; reduced motion removes animation while keeping automatic changes. The scrolling announcement strip has a pause control and reads multiline settings content.

Every existing homepage section has a database record, including statistics, product selection, video carousel, about, partners, services, values, brand directory, blog, FAQs and contact. Fictional client/testimonial examples are hidden drafts. Settings supply identity, contact details, WhatsApp destination, footer, catalog/blog headings and customer authentication marketing copy.

The video carousel retains arrows, preview selection, keyboard navigation, touch gestures and a single mounted active player. Videos come from the library or an explicitly selected custom list. Uploaded MP4/WebM videos use native playback; recognized YouTube/Vimeo links use their player. External player availability and diagnostics are provider-dependent.

Product image paths and videos are stored with product records; clearing them does not restore a legacy snapshot. Existing product photos remain local assets; new uploads are served through `/media/:id` from backend storage. Uploaded brand logos now display in the directory. Categories and brand filter options use active database records.

New pages/articles are dynamic routes, with managed metadata and sitemap entries. Public pages refresh their content on navigation/reload and check for updates every 10 seconds or when focused. Interface text such as Save, Sign in and pagination labels remains application UI.

## Original asset provenance

Existing banner/blog images reuse catalog photos. Manufacturer video references retained in migrated video records:

- [Mine A5 outdoor streaming source](https://www.minemedia.tv/solutions/MiNEMedia-Your-Professional-Outdoor-Sports-Live-Streaming-Solution-Provider.html), video `vuLrTGTWGJ8`.
- [SYNCO Xtalk source](https://www.syncoaudio.com/products/sy-xtalk), videos `1agERn1K1tU` and `OhaaX8WklMk`.
- [X-Talk product line](https://www.syncoaudio.com/collections/wireless-intercoms-headsets).

Tests use the backend migration archive as fixture input. Fixture Playwright checks are distinct from the real MongoDB/Redis/browser flows described in [the test report](../../docs/admin-cms-test-report.md).
