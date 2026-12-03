# Homepage content

The homepage uses the existing teal/navy theme, API-backed product cards and shopping routes. The banner automatically cycles every 5 seconds without navigation controls or hover/focus pauses. All slides occupy one shared grid frame, sized to fit the tallest slide at each screen width, and crossfade together without changing the banner height. Reduced-motion preferences remove the fade animation while retaining automatic slide changes. The announcement strip follows the banner directly and has its own pause control.

- `src/lib/constants/company.ts`: shared phone/email links, sample clients, testimonials and existing company partners. The user requested random client details and reviews; the entries are fictional and visibly disclosed. Replace them with approved content and set `sampleCustomerContent` to `false` when publishing real endorsements. Client logos can use local public asset paths.
- `src/lib/constants/blog.ts`: original complete articles and homepage/listing previews. Each post has its own `/blog/[slug]` route, metadata and sitemap entry. Unknown slugs display the not-found screen with a `noindex` directive. Next.js may use HTTP 200 for this screen when the shared loading boundary has already started streaming.
- `src/lib/constants/product-videos.ts`: product-specific videos keyed by SKU plus a homepage collection of Mine A5 and SYNCO Xtalk manufacturer guides. The video carousel provides previous/next controls, direct thumbnail selection, keyboard navigation and caption-area swiping. Only the selected iframe is mounted, so changing slides stops the previous player. The responsive 16:9 iframe uses YouTube's privacy-enhanced domain, lazy loading, fullscreen and an external playback fallback. Playback depends on YouTube availability and the visitor's connection.
- `src/lib/constants/brands.ts`: shared homepage/catalog brand directory and filters. All brands use uniformly sized, centered name cards without logos, while preserving catalog filters and official website links.

Trending Products uses current catalog records, prices, images and product URLs; it is an editorial selection rather than a sales-volume ranking. The existing API has no popularity metrics.

## Asset sources

Product banner and blog images reuse the existing local catalog photos. Video posters are saved locally from the corresponding YouTube `hqdefault.jpg` thumbnails. Manufacturer references:

- X-Talk manufacturer/product-line reference: <https://www.syncoaudio.com/collections/wireless-intercoms-headsets>.
- SYNCO guide source: <https://www.syncoaudio.com/products/sy-xtalk>, linking to <https://www.youtube.com/watch?v=1agERn1K1tU> and <https://www.youtube.com/watch?v=OhaaX8WklMk>.
- Mine A5 video source: <https://www.minemedia.tv/solutions/MiNEMedia-Your-Professional-Outdoor-Sports-Live-Streaming-Solution-Provider.html>, linking to <https://www.youtube.com/watch?v=vuLrTGTWGJ8>.

`tests/e2e/home-updates.spec.ts` checks the requested interactions and responsive geometry alongside the existing commerce regression suite. These tests use the isolated local API fixture, not live orders or payments.
