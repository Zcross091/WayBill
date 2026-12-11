# Contributing to WayBill

Thanks for your interest in contributing to WayBill! WayBill is a free, no-sign-up group trip split-expense calculator. Contributions of all kinds are welcome — bug reports, feature ideas, documentation, design, and code.

## How to contribute

### 1. Report a bug or suggest a feature

Open an issue on GitHub and include:
- A clear title and description
- Steps to reproduce (for bugs)
- Expected vs. actual behavior
- Your browser/OS and screen size (for UI issues)
- Screenshots, if applicable

### 2. Set up the project

```bash
git clone https://github.com/Zcross091/WayBill.git
cd WayBill
npm install
npm run dev          # Vite dev server on http://localhost:3000
npm run lint         # tsc --noEmit — run before submitting
```

### 3. Make your changes

- Follow the existing code style and TypeScript types in `src/types/trip.ts`.
- Match the design tokens in `src/utils/format.ts` and `site/styles.css`.
- Keep components small and focused; prefer reuse over new code.
- Add or update tests for affected features (`src/utils/settlement.test.ts`).
- Update documentation when behavior changes (README, CONTRIBUTING, changelog).

### 4. Submit a pull request

- Push to a feature branch (not `main`).
- Open a PR against `main` with a clear description of what and why.
- Ensure `npm run lint` passes and the app builds (`npm run build`).
- Do not commit secrets (`.env`, credentials, keys). `.env` is gitignored.

## CodeRabbit reviews on every PR

Every pull request — opened, updated, reopened, ready-for-review; any base
branch; drafts; all file changes — is reviewed by **CodeRabbit**. The
`CodeRabbit Review` workflow ([.github/workflows/coderabbit-review.yml](.github/workflows/coderabbit-review.yml))
posts `@coderabbitai review` on every PR event so no PR is skipped; what runs
and what's required comes from [`.coderabbit.yaml`](.coderabbit.yaml).
The `CodeRabbit` check on `main` is required by branch protection, so PRs
can't merge while reviews are in progress or failed. CodeRabbit requests
changes for blocking findings and `error`-mode pre-merge checks; address
findings, resolve threads, or have an authorized person dismiss/override them.
CodeRabbit may approve when required threads and checks are satisfied; it
never merges. PR authors can't silence checks. (Docs note that `skipped` or
rate-limited reviews count as passing for the check run itself; re-trigger.)

Manual re-review: comment `@coderabbitai review`. Full review from scratch:
`@coderabbitai full review`. `@coderabbitai help` lists commands.

Notes:
- CodeRabbit's OSS tier can't run *automatic* reviews on repos with fewer
  than 10 stars; this workflow triggers reviews explicitly.
- Rate limits or CodeRabbit outages can leave `Review rate limited` /
  `Review skipped`; re-trigger when capacity returns. Ask maintainers rather
  than disabling checks.

## Code style

- TypeScript, strict. Use the existing interfaces in `src/types/trip.ts`.
- React 19 + Vite + Tailwind CSS v4.
- Tailwind utility classes; custom CSS only in `site/styles.css` / `src/index.css`.
- Lucide icons; `motion` for animations.
- Descriptive `alt` text on images; keyboard-navigable interactive elements.

## Community

- Be respectful and inclusive.
- No paid-feature work in this release (planned for later). Keep the core free and offline-first.

## License

By contributing, you agree your contributions are licensed under the [MIT License](./LICENSE).