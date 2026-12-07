<p align="center">
  <img src="frontend/public/logo-amber.png" alt="Social_Hub Logo" width="88" />
</p>

<h1 align="center">Social_Hub</h1>

<p align="center">
  Full-stack social networking platform featuring personalized feeds, user profiles, follow requests, real-time messaging, notifications, and secure authentication — powered by Next.js 15, NestJS 11, GraphQL, PostgreSQL, and Redis.
</p>

---

## Navigation

- [Features](#features)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [Key Architectural Decisions](#key-architectural-decisions)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Local Development Setup](#local-development-setup)
- [Docker Workflows & Deployment Architecture](#docker-workflows--deployment-architecture)
- [Vercel Multi-Service Deployment](#vercel-multi-service-deployment)
- [Environment Configuration Reference](#environment-configuration-reference)
- [Database, GraphQL & Security Overview](#database-graphql--security-overview)
- [Testing & CI](#testing--ci)
- [Documentation Links](#documentation-links)
- [Contributing & License](#contributing--license)

---

## Features

- **Authentication & Account Lifecycle:** Email/password registration and login, 6-digit email verification, password reset via email, Google & GitHub OAuth 2.0, `httpOnly` cookie sessions, and SHA-256 hashed refresh-token rotation with reuse detection.
- **Social Graph & Privacy Controls:** Public and private user profiles, follow/unfollow, pending/accepted/rejected follow requests, suggested users, debounced user search, and real-time online/offline presence.
- **Social Feed & Engagement:** Cursor-paginated `"For you"` and `"Following"` feeds, multi-image posts, 5 reaction types (`LIKE`, `LOVE`, `HAHA`, `WOW`, `SAD`), nested comments and replies, post saving, reporting, and `"Not Interested"` filtering.
- **Real-Time Messaging & Chatrooms:** Direct messages and group chatrooms with role-based membership (`OWNER`, `ADMIN`, `MODERATOR`, `MEMBER`), typing indicators, image attachments, and live message delivery over GraphQL subscriptions.
- **Notifications:** Persistent notifications (`LOGIN`, `COMMENT_ON_POST`, `REPLY_ON_COMMENT`, `REACTION_ON_POST`, `NEW_FOLLOWER`, `FOLLOW_REQUEST`, `FOLLOW_ACCEPTED`, `POST_DELETED`) with unread counts and mark-as-read actions.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | Next.js 15 (App Router, Turbopack), React 19, TypeScript 5.9, Tailwind CSS 4, Radix UI, Zustand 5, Apollo Client 4, GraphQL Code Generator, Zod 4 |
| **Backend** | NestJS 11, Apollo Server 4 (code-first GraphQL), `@nestjs/cqrs`, `@nestjs/event-emitter` (`EventEmitter2`), `graphql-ws`, Passport/JWT, `bcrypt`, Nodemailer |
| **Database** | PostgreSQL 16, Prisma ORM 6 (`@prisma/client`) |
| **Realtime & Rate Limiting** | Redis 7, `ioredis` (lazy initialization, dynamic TLS), `graphql-redis-subscriptions` (`LazyRedisPubSub`) |
| **Media & Auth Providers** | Cloudinary (unsigned direct browser uploads), Google OAuth 2.0, GitHub OAuth 2.0 |
| **Deployment & CI** | Docker & Docker Compose (`dev`, `default`, `prod`), Vercel Multi-Service (`vercel.json`), GitHub Actions (`.github/workflows/ci.yml`) |

---

## System Architecture

```mermaid
flowchart LR
  Browser["Browser (Next.js App)"]
  Apollo["Apollo Client 4 (HTTP + graphql-ws)"]
  Cloudinary["Cloudinary (Direct Image Upload)"]
  Next["Next.js 15 Frontend"]
  Nest["NestJS 11 Backend (/api)"]
  GQL["GraphQL & REST Controllers"]
  CQRS["CQRS CommandBus / QueryBus & Handlers"]
  Events["EventEmitter2 Domain Events"]
  Prisma["Prisma ORM 6"]
  PG[("PostgreSQL 16")]
  Redis[("Redis 7 (PubSub & Rate Limits)")]
  SMTP["SMTP Provider (Nodemailer)"]
  OAuth["Google / GitHub OAuth 2.0"]

  Browser -->|UI & Client State| Next
  Browser -->|Unsigned XHR Upload| Cloudinary
  Browser -->|OAuth Redirect| OAuth
  OAuth -->|Callback /api/auth/*/callback| Nest
  Next --> Apollo
  Apollo -->|HTTP POST /api/graphql| GQL
  Apollo <-->|WebSocket graphql-ws /api/graphql| GQL
  GQL --> Nest
  Nest --> CQRS
  CQRS --> Prisma
  CQRS --> Events
  CQRS -->|Publish / Subscribe| Redis
  Events --> Prisma
  Events --> SMTP
  Prisma --> PG
```

---

## Key Architectural Decisions

- **Unified `/api` Backend Prefix:** `backend/src/main.ts` applies `app.setGlobalPrefix('api')` and `AppModule` mounts GraphQL at `/api/graphql`. This prevents route collisions with Next.js `/auth/*` pages when both services share a single domain (such as Vercel multi-service routing).
- **CQRS + Event-Driven Side Effects:** GraphQL resolvers stay thin and dispatch commands/queries via `CommandBus` and `QueryBus`. Secondary side effects (confirmation emails, login alerts, comment/reaction notifications, and `lastSeenAt` updates) are decoupled through `EventEmitter2`.
- **HttpOnly Cookies + Refresh Token Rotation:** Access (`1h`) and refresh (`15d`) JWTs are issued as `httpOnly` cookies. Refresh tokens are SHA-256 hashed in PostgreSQL (`Credential.refreshToken`); presenting a stale or mismatched refresh token immediately revokes the stored token and clears cookies.
- **PostgreSQL Advisory Locks for Direct Chats:** Creating a direct message chatroom acquires a transaction-scoped `pg_advisory_xact_lock` on the sorted user ID pair to prevent duplicate DM rooms under concurrent requests.
- **Direct Browser Uploads to Cloudinary:** Images are uploaded directly from the browser to Cloudinary using an unsigned upload preset; only the resulting `secure_url` values are persisted in PostgreSQL.
- **Transient Realtime vs. Persistent State:** Messages, notifications, and `lastSeenAt` are persisted in PostgreSQL, while Redis distributes transient PubSub events (typing indicators, live presence, new messages, chatroom creation) and backs `RateLimitGuard`. Both `RedisService` and `LazyRedisPubSub` (publisher and subscriber) initialize connections lazily and safely coalesce concurrent connection attempts, so startup and `/api/health` never open Redis connections.

---

## Project Structure

```text
Social_Hub/
├── .github/workflows/ci.yml        # CI pipeline (backend, frontend, Docker config checks)
├── backend/                        # NestJS 11 GraphQL & REST API service
│   ├── prisma/                     # Prisma schema, 9 migrations, and seed.ts
│   ├── src/                        # Domain modules (auth, user, post, comment, notification, message, chatroom, mail, token, prisma, redis, common, types, utils)
│   ├── test/                       # Jest E2E configuration and tests
│   └── Dockerfile                  # Multi-stage production backend image
├── frontend/                       # Next.js 15 App Router web client
│   ├── src/                        # App routes, components, hooks, Zustand stores, GraphQL operations, generated types
│   ├── public/                     # Static logos, icons, and fallback images
│   ├── apolloClient.ts             # Split HTTP/WebSocket Apollo Client configuration
│   ├── codegen.ts                  # GraphQL Code Generator config
│   └── Dockerfile                  # Multi-stage standalone Next.js image
├── docker-compose.yml              # Full local production-like stack (Postgres, Redis, Backend, Frontend)
├── docker-compose.dev.yml          # Development stack with hot reload
├── docker-compose.prod.yml         # Production containers connecting to external managed Postgres & Redis
├── vercel.json                     # Vercel multi-service configuration (frontend + backend)
├── .env.example                    # Root environment reference
├── .env.development.example        # Development environment template
└── .env.production.example         # Production environment template
```

---

## Prerequisites

- **Node.js:** `22+` (Docker images use `node:22-slim` / `node:22-alpine`; CI runs Node.js 22; tested with Node.js 24)
- **npm:** `10+`
- **Docker & Docker Compose:** Required for containerized workflows
- **PostgreSQL 16 & Redis 7:** Local instances or Docker containers

---

## Local Development Setup

### 1. Start PostgreSQL and Redis (Docker)

```bash
docker compose -f docker-compose.dev.yml up -d postgres redis
```

### 2. Run the Backend

```bash
cd backend
cp .env.example .env
# Edit .env with your database, Redis, JWT secrets (32+ chars), SMTP, and OAuth credentials
npm install
npx prisma generate
npx prisma db push
# Optional: seed sample users, posts, comments, notifications, and chatrooms
npm run seed
npm run start:dev
```

The backend listens on `http://localhost:5000` (GraphQL at `http://localhost:5000/api/graphql`, health check at `http://localhost:5000/api/health`).

### 3. Run the Frontend

```bash
cd frontend
# Create .env.local with NEXT_PUBLIC_API_URL, NEXT_PUBLIC_WS_URL, NEXT_PUBLIC_API_BASE_URL, and Cloudinary settings
npm install --legacy-peer-deps
npm run dev
```

The frontend runs at `http://localhost:3000`.

---

## Docker Workflows & Deployment Architecture

The repository provides three Docker Compose configurations plus a Vercel multi-service setup:

```mermaid
flowchart TB
  subgraph DevCompose["docker-compose.dev.yml (Development)"]
    DF["frontend (node:22-alpine, :3000)"] -->|HTTP / WS| DB["backend (node:22-slim, :5000)"]
    DB --> DPG[("postgres:16-alpine (:5432)")]
    DB --> DRD[("redis:7-alpine (:6379)")]
  end

  subgraph ProdCompose["docker-compose.prod.yml (Self-Hosted Production)"]
    PF["frontend-prod (:3000)"] -->|HTTP / WS| PB["backend-prod (:5000)"]
    PB -->|TLS / Managed| EPG[("External PostgreSQL")]
    PB -->|TLS rediss://| ERD[("External Redis")]
  end

  subgraph VercelMulti["vercel.json (Vercel Multi-Service)"]
    VR["Vercel Edge Rewrites"]
    VR -->|"/api/(.*)"| VB["backend (NestJS)"]
    VR -->|"/(.*)"| VF["frontend (Next.js)"]
    VF -.->|"BACKEND_URL binding (SSR)"| VB
    VB -->|DATABASE_URL| EPG
    VB -->|REDIS_URL| ERD
  end
```

### Full Development Stack in Docker (Hot Reload)

```bash
docker compose -f docker-compose.dev.yml up
```

### Default Local Stack (Production Builds + Local Containers)

```bash
docker compose up --build
```

### Production Docker Deployment (External Managed DB & Redis)

`docker-compose.prod.yml` starts only `backend` and `frontend` with resource limits, JSON log rotation, and health checks (`/api/health` and `/`):

```bash
cp .env.production.example .env.production
# Populate .env.production with production credentials and public URLs
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
docker compose -f docker-compose.prod.yml ps
```

---

## Vercel Multi-Service Deployment

[vercel.json](vercel.json) configures a single Vercel project with two services:

- **`backend`** (`root: "backend"`, `framework: "nestjs"`): Serves `/api/(.*)` (GraphQL at `/api/graphql`, OAuth at `/api/auth/*`, health at `/api/health`). `backend/package.json` runs `prisma generate` in `postinstall`.
- **`frontend`** (`root: "frontend"`, `framework: "nextjs"`): Serves `/(.*)` and declares a service binding injecting `BACKEND_URL` for server-side requests.

When `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_API_BASE_URL` are omitted on Vercel, [frontend/apolloClient.ts](frontend/apolloClient.ts) and the OAuth buttons automatically target same-origin `/api/graphql` and `/api`. Note that Vercel serverless functions do not maintain long-lived WebSocket connections; GraphQL subscriptions require an external WebSocket-capable backend host (`NEXT_PUBLIC_WS_URL`) if needed in production.

---

## Environment Configuration Reference

See [`.env.example`](.env.example), [`.env.development.example`](.env.development.example), [`.env.production.example`](.env.production.example), and [`backend/.env.example`](backend/.env.example).

| Group | Variable | Required | Scope | Default / Notes |
| --- | --- | --- | --- | --- |
| **Database** | `DATABASE_URL` | Yes | Backend (Secret) | PostgreSQL connection string; validated at startup in production |
| **Database** | `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Docker only | Local Docker | Default `postgres` / `postgres` / `socialhub` |
| **Database** | `RUN_MIGRATIONS` | No | Backend Docker | `true` in `docker-entrypoint.sh` |
| **Redis** | `REDIS_URL` | Prod: Yes | Backend (Secret) | Defaults to `redis://localhost:6379` |
| **Redis** | `REDIS_TLS` | No | Backend | `"true"` enables TLS; also auto-enabled for `rediss://` URLs |
| **Redis** | `REDIS_TLS_REJECT_UNAUTHORIZED` | No | Backend | Defaults to `true` (rejects invalid certs unless `"false"`) |
| **Redis** | `REDIS_TLS_SERVERNAME` | No | Backend | Optional explicit TLS SNI hostname |
| **Server** | `PORT` | No | Backend | Defaults to `5000` |
| **Server** | `CLIENT_URL` | Recommended | Backend | Frontend origin for CORS and OAuth redirects; dev fallback `http://localhost:3000` |
| **Server** | `TRUST_PROXY` | No | Backend | Express `trust proxy` setting; defaults to `1` |
| **Security** | `ACCESS_TOKEN_SECRET` | Prod: Yes | Backend (Secret) | Min 32 chars; insecure placeholders rejected in production |
| **Security** | `REFRESH_TOKEN_SECRET` | Prod: Yes | Backend (Secret) | Min 32 chars, distinct from access secret; insecure placeholders rejected in production |
| **OAuth** | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URL` | Optional | Backend (Secret) | Callback path: `/api/auth/google/callback` |
| **OAuth** | `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_REDIRECT_URL` | Optional | Backend (Secret) | Callback path: `/api/auth/github/callback` |
| **Email** | `GMAIL_HOST`, `GMAIL_PORT`, `GMAIL_USER`, `GMAIL_PASSWORD` | For mail flows | Backend (Secret) | SMTP transport (`GMAIL_PASSWORD` is secret) |
| **Frontend** | `NEXT_PUBLIC_API_URL` | Local/Docker | Frontend (Public) | Browser fallback `/api/graphql`; SSR fallback `http://localhost:5000/api/graphql` |
| **Frontend** | `NEXT_PUBLIC_WS_URL` | Local/Docker | Frontend (Public) | Browser fallback `ws(s)://<host>/api/graphql`; SSR fallback `ws://localhost:5000/api/graphql` |
| **Frontend** | `NEXT_PUBLIC_API_BASE_URL` | Local/Docker | Frontend (Public) | OAuth base URL; falls back to `NEXT_PUBLIC_API_URL` without `/graphql` or `"/api"` |
| **Cloudinary** | `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET` | For uploads | Frontend (Public) | Unsigned direct browser uploads |
| **Vercel** | `BACKEND_URL`, `VERCEL_URL`, `VERCEL_PROJECT_PRODUCTION_URL` | Platform-injected | Runtime | Injected automatically by Vercel; do not set manually |

---

## Database, GraphQL & Security Overview

- **PostgreSQL & Prisma:** 14 models (`User`, `Credential`, `Follower`, `Post`, `PostImage`, `Comment`, `Reaction`, `SavedPost`, `PostReport`, `NotInterestedPost`, `Notification`, `Chatroom`, `ChatroomUser`, `Message`) across 9 migrations. Full ER diagram and index reference are in [backend/README.md](backend/README.md#8-database-documentation).
- **GraphQL & Subscriptions:** Code-first Apollo Server at `/api/graphql` (`playground: true` when `NODE_ENV !== 'production'`). Subscriptions run over `graphql-ws` using access-token authentication only (refresh tokens are explicitly rejected on WebSocket upgrades).
- **Security Controls:** `GraphQLAuthGuard` (cookie + Bearer JWT + refresh-token rotation), `RateLimitGuard` (Redis-backed sliding/fixed window on `register`, `login`, `forgotPassword`, `resetPassword`), security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Strict-Transport-Security` in production), and strict private-account visibility filters.
- **Two-Factor Authentication (2FA):** `Credential` includes `twoFactorEnabled` and `twoFactorSecret` columns, and the edit-profile UI shows a disabled `"Coming Soon"` switch; full TOTP enrollment/verification is not yet implemented.

---

## Testing & CI

CI runs on pushes and pull requests to `main` via [`.github/workflows/ci.yml`](.github/workflows/ci.yml):

```bash
# Backend
cd backend
npx prisma validate && npx prisma generate
npm test
npm run build

# Frontend
cd frontend
npm run lint
npx tsc --noEmit
npm test
npm run build

# Docker Compose validation
docker compose config
docker compose -f docker-compose.dev.yml config
docker compose -f docker-compose.prod.yml --env-file .env.production.example config
```

---

## Documentation Links

- **[Backend Documentation (`backend/README.md`)](backend/README.md)** — NestJS modules, CQRS & EventEmitter2 flows, UML component/class diagrams, PostgreSQL ER diagram, GraphQL API reference, Redis PubSub architecture, and sequence diagrams.
- **[Frontend Documentation (`frontend/README.md`)](frontend/README.md)** — App Router routes, component hierarchy, custom hooks, Apollo Client split link, GraphQL Codegen, Zustand stores, and Cloudinary uploads.

---

## Contributing & License

Contributions are welcome! Please fork the repository, create a feature branch, and open a pull request with passing tests and lint checks.

**License note:** [`backend/LICENSE`](backend/LICENSE) contains an MIT License (`Copyright (c) 2025 Estifanos Kebede`), whereas [`backend/package.json`](backend/package.json) declares `"license": "UNLICENSED"`, and neither the repository root nor `frontend/` contains a separate `LICENSE` file.
