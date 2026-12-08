# Security Policy

WayBill is a client-side group trip split-expense calculator. Trip data lives in your browser and is never sent to a server by the application itself.

## Supported versions

Only the latest release on `main` receives security updates.

## Reporting a vulnerability

Please disclose security issues responsibly. Open a private GitHub security advisory or contact the repository owner. Do not post vulnerability details publicly until they've been addressed.

## Known boundaries

- The Express `server.js` only serves static files (marketing site and SPA). It does not accept or store trip data.
- No authentication, no database, no API endpoints for trip data.
- `.env` contains `GEMINI_API_KEY` and `APP_URL` (optional AI / deployment config). `.env` is gitignored — never commit real values.
- Do not run `npm install` or `npm run dev` with untrusted `.env` contents.

## Secrets

Never commit `.env`, `credentials.json`, or any key material. If you are asked to commit such files, decline and notify the maintainer.