# Changelog

All notable changes to WayBill are documented here.

## Unreleased

- Public marketing website mounted at root (`site/`), SPA at `/app/`
- README.md (SEO-optimized), LICENSE, CONTRIBUTING.md, SECURITY.md added
- Slideshow gallery of asset photos (`site/gallery.html`)

## 2026-12-08 — Marketing website launch

- Removed calculator demo from marketing site; site is now pure advertisement
- `site/index.html` homepage with hero, how-it-works, screenshots, features, FAQ, CTA
- JSON-LD (Organization, WebApplication, FAQPage), Open Graph, Twitter card, sitemap.xml, robots.txt
- Express `server.js` routes `/` → `site/`, `/app/*` → SPA

## 2026-12-07 — Multi-currency support and FX handling

- 8 currencies (USD, EUR, GBP, JPY, CAD, CHF, AUD, MXN)
- Cross-currency conversion with rounding to smallest currency unit

## 2026-12-06 — TripSplit project structure initialized

- React 19 + Vite + Tailwind SPA
- Group trip split-expense calculator with minimum-transfer settlement