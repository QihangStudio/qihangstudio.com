# Qihang Studio

> **Data, image, and the stories between them.**

Qihang Studio is my personal website and creative workspace for **data, visual practice, research, and experimentation**.

The site is designed as a place where statistical thinking and visual work can exist within the same system — not as separate portfolios, but as different ways of understanding and communicating information.

## Current Sections

- **Solutions** — data analysis, statistical reasoning, research, and computational work
- **Gallery** — visual art, design, image-making, and creative experiments
- **About** — background, experience, interests, CV, and contact
- **Language** — multilingual support, designed to scale beyond English and Chinese

## Design Direction

The visual system is built around:

- editorial typography
- generous whitespace
- restrained neutral colors
- a shared spectrum of champagne, rose, lavender, and periwinkle
- lightweight geometric elements inspired by data visualization
- minimal motion and interface decoration

The goal is to keep the site calm, precise, and visual — somewhere between a personal portfolio, a research studio, and an editorial publication.

## Architecture and directories

- `frontend/` — public HTML, CSS, vanilla JavaScript and website assets; Cloudflare Static Assets root.
- `frontend/assets/interactive/` — visitor identity, presentation, comments, administration and localized interface modules.
- `frontend/notes/` — Personal Notes index, written essays and the interactive presentation route.
- `backend/` — Cloudflare Worker API, moderation policy, D1 migrations and [implementation/setup documentation](backend/README.md).
- `tests/` — local API, privacy, moderation and presentation-manifest tests.
- `tools/interactive-notes/` — source extraction utilities, not part of the deployed website.
- `private/` — ignored manuscripts and production sources, including `interactive-notes/lake-of-art-loch-of-memory/`; never deployed.
- `data-solutions/` — existing data-analysis working files.
- `node_modules/`, `.wrangler/` — ignored dependencies and local development state.

## Local development

```sh
npm ci
npm run db:local
npm run dev -- --var LOCAL_DEV:true
npm test
```

Use the HTTP development server for interactive features. A direct `file://` preview only supports static content. Ordinary pages stay public; visitor Login is required only for the interactive experience.

## Status

Personal Notes, multilingual essays, Gallery and the local interactive-note implementation are present. The real D1 database is initialized and bound. Production Turnstile, IP_SALT and Cloudflare Access configuration remain required for their respective features before the interactive backend is put into service. The exact setup, tests and known fidelity limits are documented in [backend/README.md](backend/README.md). Development history is recorded in [DEVLOG.md](DEVLOG.md).

## Repository

GitHub: [QihangStudio](https://github.com/QihangStudio)

## Author

**Qihang Cheng**

Personal work in data, research, computation, and visual practice.

---

© 2026 Qihang Studio
