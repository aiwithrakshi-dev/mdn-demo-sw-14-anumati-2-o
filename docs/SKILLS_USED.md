# Skills and references used

| Skill / source | Why it was used | Outcome |
| --- | --- | --- |
| `webdev` | Initialise the Manus web project, declare the dev runtime, preview, checkpoints and publish | Project `anumati` (web-db-user template) with React 19 + Vite + Express + Drizzle MySQL |
| `builtin-llm-models` | Understand model/API options for optional summarisation | No model calls are required at runtime; the app is deterministic |
| `data-analysis` | Table/chart conventions for dashboard and reports | Recharts line/bar charts with token colors |
| `imagegen` | Visual asset guidance for landing and illustrations | All visuals are generated in code (SVG/three.js); no stock images |
| `slides` | Not used — the deliverable is a web application, not a deck | — |
| `office` / `office-documents` | Not used — PDFs are generated server-side with pdfkit | — |
| `webdev` runtime guides | Dev command declaration, SPA fallback, route manifest | `client/public/manus-routes.json`, `pnpm dev` on port 3000 |
| `vitest` (project config) | Domain unit tests | `server/domain/rules.test.ts` |

## Notable external libraries

- `dxf-parser` for layer-based measurement of DXF drawings.
- `pdfkit` for server-side pre-check report PDFs.
- `pdfjs-dist` for rendering PDF drawings in the viewer and thumbnails.
- `@react-three/fiber`, `@react-three/drei`, `three` for the landing, onboarding and envelope scenes.
- `gsap`, `@gsap/react`, `lenis` for landing-page motion.
- `pino` / `pino-http` for structured request logging.
- `bcryptjs` for password hashing; `helmet`, `cookie-parser`, `node-cron` for server hardening and jobs.
