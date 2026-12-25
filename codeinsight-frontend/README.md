# CodeInsight AI — Frontend

[![Next.js](https://img.shields.io/badge/Next.js-16.5.2-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.3.1-149ECA?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3.3-38B2AC?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

CodeInsight AI is the Next.js frontend for authenticating users, importing Java projects, starting asynchronous analyses, reviewing findings, exporting reports, and administering user accounts.

For implementation-level details and extension procedures, see the [French frontend technical guide](GUIDE_FRONTEND_FR.md).

## Contents

- [CodeInsight AI — Frontend](#codeinsight-ai--frontend)
  - [Contents](#contents)
  - [Overview](#overview)
  - [Main features](#main-features)
    - [Implemented](#implemented)
    - [Partial or backend-dependent](#partial-or-backend-dependent)
    - [Not implemented](#not-implemented)
  - [User roles](#user-roles)
  - [Technology stack](#technology-stack)
  - [Architecture](#architecture)
  - [Directory structure](#directory-structure)
  - [Prerequisites](#prerequisites)
  - [Installation and environment](#installation-and-environment)
  - [Running the application](#running-the-application)
    - [Development](#development)
    - [Lint](#lint)
    - [Production](#production)
  - [Backend Integration](#backend-integration)
    - [Verified API Endpoints](#verified-api-endpoints)
    - [Project Upload](#project-upload)
    - [Analysis Polling](#analysis-polling)
  - [Application Routes](#application-routes)
  - [Styling and Accessibility](#styling-and-accessibility)
  - [Testing](#testing)
  - [Troubleshooting](#troubleshooting)
    - [HTTP 502](#http-502)
    - [Redirect to `/login`](#redirect-to-login)
    - [ZIP upload failure](#zip-upload-failure)
    - [Port already in use](#port-already-in-use)
    - [Hydration warning](#hydration-warning)
    - [Build or lint errors](#build-or-lint-errors)
  - [Security](#security)
  - [Project information](#project-information)

## Overview

The browser uses same-origin `/api/*` requests. A Next.js route handler forwards them to the Java backend configured by `BACKEND_URL`; the browser never calls WildFly directly. Session cookies are relayed by the proxy and remain scoped to the frontend origin.

## Main features

### Implemented

- Registration and login with session verification
- Developer workspace with project dashboard, profile, and project history
- ZIP project import with drag-and-drop and `.zip` extension validation
- Multipart `FormData` upload
- Asynchronous analysis polling every three seconds
- Score, severity distribution, synthesis, and detailed findings
- Browser-side search, severity filtering, and severity/file sorting
- PDF download and QR image display
- Failed-analysis retry
- Administrator user listing, developer promotion, deletion confirmation, and self-deletion protection
- Responsive layouts and accessibility states

### Partial or backend-dependent

- PDF and QR availability depends on backend endpoints
- ZIP/Maven content validation belongs to the backend
- Analysis and report availability depends on backend services and data
- Administrator authorization must be enforced by the backend

### Not implemented

- Byte-level upload progress
- Frontend archive/content validation
- Automated unit or end-to-end tests
- Public guest access or offline mode

## User roles

| Role | Frontend access |
|---|---|
| Developer | Login, project dashboard, project import, personal profile, analyses, PDF/QR report access, logout |
| Administrator | Developer features plus user listing, promotion, and account deletion |

The `/admin/utilisateurs` page checks `/api/auth/me` before showing administrative controls. This is a UI guard, not a security boundary; the backend must enforce the role on every administrative endpoint.

## Technology stack

| Technology | Version | Purpose |
|---|---|---|
| Next.js | 16.5.2 | App Router, layouts, route handlers, builds |
| React | 19.3.1 | Interactive client components |
| TypeScript | 5.x | Strict static typing |
| Tailwind CSS | 4.3.3 | Package integration; imported from the global stylesheet |
| ESLint | 10.x | JavaScript/TypeScript linting |
| eslint-config-next | 16.5.2 | Next.js and Core Web Vitals rules |

The project mainly uses handwritten CSS in `src/app/globals.css`. Tailwind is imported there, but there is no Tailwind configuration file or established utility-class codebase.

## Architecture

```mermaid
flowchart LR
    Browser[Browser] -->|App Router pages| Frontend[Next.js / React]
    Frontend -->|same-origin /api/*| Proxy[Next.js proxy route]
    Proxy -->|HTTP, JSON, multipart, cookies| Backend[Java API]
    Backend -->|JSON, PDF, QR, cookies| Proxy
    Proxy --> Frontend
```

- App Router pages live in `src/app/*/page.tsx`.
- `DashboardShell` provides authenticated navigation and calls `/api/auth/me` before rendering workspace children.
- `AuthCard` shares the login and registration form behavior.
- `src/lib/api.ts` constructs same-origin requests, adds JSON headers, handles `FormData`, disables caching, and converts HTTP failures to `ApiError`.
- `src/lib/types.ts` contains shared frontend types for users, projects, analyses, and findings.
- `src/app/api/[...path]/route.ts` forwards supported HTTP methods to the configured backend and rewrites session cookie paths.
- `src/app/globals.css` contains the complete application stylesheet and all responsive breakpoints.

## Directory structure

```text
codeinsight-frontend/
├── public/
├── src/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   ├── globals.css
│   │   ├── login/page.tsx
│   │   ├── register/page.tsx
│   │   ├── projets/
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx
│   │   │   ├── import/page.tsx
│   │   │   └── profil/page.tsx
│   │   ├── analyses/
│   │   │   ├── layout.tsx
│   │   │   └── [id]/page.tsx
│   │   ├── admin/
│   │   │   ├── layout.tsx
│   │   │   └── utilisateurs/page.tsx
│   │   └── api/[...path]/route.ts
│   ├── components/
│   │   ├── auth-card.tsx
│   │   └── dashboard-shell.tsx
│   └── lib/
│       ├── api.ts
│       └── types.ts
├── eslint.config.mjs
├── next.config.ts
├── package.json
├── package-lock.json
├── tsconfig.json
├── README.md
└── GUIDE_FRONTEND_FR.md
```

`public/` is currently empty. No source-level `favicon.ico` file is present.

- `src/app/` contains routes, layouts, proxy handlers, and global styles.
- `src/components/` contains shared authentication and workspace components.
- `src/lib/api.ts` contains the browser API client.
- `src/lib/types.ts` contains shared TypeScript domain types.
- `public/` exists but has no files in the current source tree.

## Prerequisites

| Requirement | Verified detail |
|---|---|
| Node.js | 20.9.0 or newer (Next.js engine requirement) |
| npm | Package manager; `package-lock.json` is committed |
| Java backend | Required for authentication and project workflows |
| Browser | JavaScript, same-origin cookies, and HTML dialogs/image support |

## Installation and environment

```bash
cd codeinsight-frontend
npm ci
```

Create `.env.local` in the frontend root if it does not exist:

```dotenv
BACKEND_URL=http://127.0.0.1:8080/codeinsight-ai
PUBLIC_APP_URL=http://127.0.0.1:3000
```

`BACKEND_URL` must be the WildFly application context without a trailing `/api`; the proxy appends `/api` itself. The fallback is `http://localhost:8080/codeinsight-ai`. `PUBLIC_APP_URL` is optional and should be set to the frontend's externally reachable base URL when the app is behind a proxy or users will scan QR codes from another device. If unset, the request's browser origin is used. QR codes open the protected report page, which redirects unauthenticated users to login and returns them to the report afterward. Restart Next.js after changing `.env.local`.

## Running the application

### Development

```bash
npm run dev
npm run dev -- --port 3001
```

Next.js normally uses port 3000 and selects another port if occupied.

### Lint

```bash
npm run lint
```

### Production

```bash
npm run build
npm run start -- --hostname 127.0.0.1 --port 3101
```

Open `http://127.0.0.1:3101` after the build completes.

No `test` script is configured.

## Backend Integration

The API client in `src/lib/api.ts` sends same-origin requests to `/api/*` with:

- `Accept: application/json`
- `Content-Type: application/json` for JSON bodies
- `credentials: "same-origin"`
- `cache: "no-store"`
- Browser-generated multipart boundaries for `FormData`

The proxy in `src/app/api/[...path]/route.ts`:

- Reads `BACKEND_URL`, with `http://localhost:8080/codeinsight-ai` as a fallback.
- Uses `PUBLIC_APP_URL` for QR destinations when configured; otherwise uses the incoming frontend origin.
- Removes `/api` from the incoming path and appends it to the backend URL.
- Forwards accepted headers, bodies, query parameters, and session cookies.
- Copies response headers including PDF disposition and locations.
- Rewrites backend cookie paths to `/`.
- Returns HTTP `502` when WildFly is unreachable.

### Verified API Endpoints

| Method | Endpoint | Frontend use |
|---|---|---|
| POST | `/api/auth/login` | Authenticate |
| POST | `/api/auth/register` | Register a developer |
| POST | `/api/auth/logout` | End the session |
| GET | `/api/auth/me` | Retrieve the current user |
| GET | `/api/projets` | List accessible projects |
| POST | `/api/projets` | Import a ZIP project |
| GET | `/api/projets/{id}/analyses` | Read project analysis history |
| POST | `/api/projets/{id}/analyses` | Queue an analysis |
| GET | `/api/analyses/{id}` | Read or poll analysis results |
| GET | `/api/analyses/{id}/rapport.pdf` | Download the private PDF report |
| GET | `/api/analyses/{id}/qr.png` | Load a QR code for a public tokenized PDF share |
| GET | `/api/public/rapports/{token}` | Open a shared PDF without authentication; the unguessable token grants read-only access |
| GET | `/api/admin/utilisateurs` | List users |
| POST | `/api/admin/utilisateurs/{id}/promouvoir` | Promote a developer |
| DELETE | `/api/admin/utilisateurs/{id}` | Delete a user |

The detailed contract is in [the backend API documentation](../codeinsight-backend/README.md#api-documentation).

### Project Upload

The import form sends a `FormData` object containing:

- `nom`: project name
- `archive`: ZIP file

The browser rejects names not ending in `.zip`. The backend remains responsible for archive integrity and Maven project structure.

### Analysis Polling

The analysis page requests `/api/analyses/{id}` immediately and schedules another request after three seconds if status is `EN_ATTENTE` or `EN_COURS`. Polling stops on unmount or final status.

## Application Routes

| Route | Purpose | Main functionality | Role |
|---|---|---|---|
| `/` | Session entry | Calls `/api/auth/me` and redirects | Public entry |
| `/login` | Sign in | Email/password form and API errors | Public |
| `/register` | Account creation | Developer details and password confirmation | Public |
| `/projets` | Project dashboard | Metrics, project table, and analysis launch | Developer/Administrator |
| `/projets/import` | Project import | Name and ZIP selection or drag/drop | Developer/Administrator |
| `/projets/profil` | Personal profile | Personal projects, counts, and logout | Developer/Administrator |
| `/analyses/{id}` | Analysis report | Score, severity, synthesis, findings, PDF, QR, retry | Developer/Administrator |
| `/admin/utilisateurs` | User administration | List, promote, and delete users | Administrator |

## Styling and Accessibility

The interface uses neutral surfaces, an indigo primary palette, and dedicated severity colors:

| Token | Role |
|---|---|
| `--brand` | Primary indigo accent |
| `--brand-dark` | Strong indigo text and hover |
| `--paper` | Application background |
| `--surface` | Cards and panels |
| `--line` / `--line-strong` | Borders and dividers |
| `--critical` | Critical severity |
| `--high` | High severity |
| `--medium` | Medium severity |
| `--low` / `--success` | Low severity and success |
| `--danger` | Destructive actions and errors |

Body text uses Inter, Segoe UI, or system sans-serif fallbacks. Selected display headings use Georgia.

Responsive rules apply at `900px`, `700px`, and `420px`. Tables provide horizontal scrolling where their minimum width exceeds the viewport.

Accessibility features include semantic labels, live status regions, visible focus outlines, table captions and column scopes, native dialogs, reduced-motion handling, and text alongside severity indicators.

## Testing

Available validation commands:

```bash
npm run lint
npm run build
```

No Jest, Vitest, Playwright, Cypress, or `npm test` configuration is implemented.

Manually verify registration, login, session redirects, project import, pending/running/completed/failed analyses, finding search/filter/sort, PDF download, QR rendering, profile logout, administrator actions, mobile layout, and keyboard navigation.

## Troubleshooting

### HTTP 502

Verify:

1. WildFly is running and the application context is deployed.
2. `BACKEND_URL` has the correct protocol, host, port, and context path.
3. `BACKEND_URL` does not end with `/api`.
4. Next.js was restarted after `.env.local` changed.
5. Container or host networking resolves `localhost`/`127.0.0.1` correctly.

### Redirect to `/login`

Check `/api/auth/me`, backend session cookies, proxy cookie rewriting, and same-origin use. A `401` before authentication is expected.

### ZIP upload failure

The frontend only checks the filename extension. For a backend rejection, verify the archive content, Maven `pom.xml`, backend extraction permissions, and multipart fields `nom` and `archive`.

### Port already in use

Use the local URL printed by Next.js. It may switch from port 3000 to 3001.

### Hydration warning

A `cz-shortcut-listen` attribute may be injected by a browser extension. Test in a clean browser profile or with extensions disabled.

### Build or lint errors

```bash
npm run lint
npm run build
```

The current source build succeeds. ESLint may report warnings under `.github/modernize/`; those files are outside the audited frontend source tree.

## Security

- Keep `.env.local` out of source control.
- Never place secrets, database passwords, cookies, or private project content in frontend files.
- Use `/api/*` rather than direct browser calls to WildFly.
- Treat a public report token as a bearer link: anyone who has it can view that report.
- Treat hidden navigation and disabled controls only as UI behavior; enforce identity and role in the backend.
- Keep archive security and Maven validation in the backend.
- Do not log passwords, session cookies, or private project content.

## Project information

- Project: CodeInsight AI
- Frontend: Next.js, React, and TypeScript
- Detailed guide: [GUIDE_FRONTEND_FR.md](GUIDE_FRONTEND_FR.md)
- Backend repository documentation: [CodeInsight AI backend README](../codeinsight-backend/README.md)

The backend technology details and public repository URL cannot be expanded beyond the verified frontend integration without source outside this frontend workspace.
