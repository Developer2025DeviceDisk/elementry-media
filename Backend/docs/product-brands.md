# Product brands

Brands are database records managed at `/admin/manage/brands`. Add/edit the name, slug, official link, logo, description, display order, visibility and SEO there. Assign a brand through the product editor's selector. No frontend code or catalog snapshot needs editing.

The existing directory was imported from the prior storefront, including MiNE Media and CNDLive used by current products. It describes the store's supplied range, not authorized dealership status. Only existing local logos were imported; admins can upload replacements. A hidden brand disappears from the directory/filter options without deleting its product history.

`products.brand` is an optional name. The API combines exact case-insensitive `brand` filtering with literal `q`, category, prices, rating and pagination. Products without a brand remain in the unfiltered catalog. Product pages use the active brand record for its official link; brand catalog metadata uses saved SEO. Empty inventory displays an honest empty state.

Referenced brand names must be reassigned before changing the identifier or deleting the record. This prevents products from silently losing their association. Product reads bypass stale result caching; public pages also refresh when the content revision changes.

The one-time source archive is `content/site-content.json`. Subsequent restarts preserve saved edits and do not restore deleted brands. See [CMS status](../../docs/admin-panel-status.md) and [test results](../../docs/admin-cms-test-report.md) for verification.
