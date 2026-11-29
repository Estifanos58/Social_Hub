# Social_Hub Frontend

Next.js 15 (App Router) web client for Social_Hub — built with **React 19**, **TypeScript 5.9**, **Apollo Client 4**, **Zustand 5**, **Tailwind CSS 4**, **Radix UI**, and **Zod 4**.

---

## Table of Contents

1. [Frontend Overview](#1-frontend-overview)
2. [Application Routes](#2-application-routes)
3. [Frontend Architecture](#3-frontend-architecture)
4. [Apollo Client and GraphQL](#4-apollo-client-and-graphql)
5. [GraphQL Code Generation](#5-graphql-code-generation)
6. [State Management](#6-state-management)
7. [Application Features](#7-application-features)
8. [File Uploads (Cloudinary)](#8-file-uploads-cloudinary)
9. [Installation, Scripts & Deployment](#9-installation-scripts--deployment)

---

## 1. Frontend Overview

- **Next.js 15 & React 19:** Uses the App Router (`src/app/`) with Turbopack for local development and builds (`output: "standalone"` in [`next.config.ts`](next.config.ts)).
- **TypeScript 5.9:** Strict type safety across components, Zustand stores, Zod validators, and generated GraphQL operation types.
- **Apollo Client 4:** Split HTTP + WebSocket (`graphql-ws`) pipeline for queries, mutations, and live subscriptions.
- **Zustand 5:** Lightweight client state for authentication/session (`useUserStore`), UI/modal/optimistic comments (`useGeneralStore`), and chatroom lists (`userMessageStore`).
- **Tailwind CSS 4 & Radix UI:** Responsive dark-mode design system with accessible dialogs, switches, checkboxes, and Sonner toasts.

---

## 2. Application Routes

```text
src/app/
├── layout.tsx                      # RootLayout (Geist fonts, dark class, Providers)
├── providers.tsx                   # ApolloProvider, Sonner Toaster, ProtectedRoute
├── (dashboard)/
│   ├── layout.tsx                  # Two-column shell (LeftSideBar + main + global Modal)
│   ├── page.tsx                    # / — "For you" & "Following" infinite-scroll feed + RightSideBar
│   ├── message/
│   │   ├── page.tsx                # /message — Opens chat drawer & empty-state container
│   │   └── [id]/page.tsx           # /message/[id] — Real-time DM & group chat thread
│   ├── post/[id]/page.tsx          # /post/[id] — Standalone post detail & privacy handling
│   └── profile/
│       ├── [id]/page.tsx           # /profile/[id] — User profile, follow requests & media grid
│       └── edit/page.tsx           # /profile/edit — Profile settings, avatar upload, privacy & 2FA badge
└── auth/
    ├── layout.tsx                  # Split AuthShowcase + form layout
    ├── page.tsx                    # /auth — Login / Sign Up + Google & GitHub OAuth
    ├── resetpassword/page.tsx      # /auth/resetpassword — Two-step email code password reset
    ├── verify/page.tsx             # /auth/verify — Email verification code entry
    └── social-callback/page.tsx    # /auth/social-callback — Post-OAuth cookie session landing & redirect
```

---

## 3. Frontend Architecture

- **Layouts & Client Boundaries:** `RootLayout` (`src/app/layout.tsx`) is a Server Component that wraps children in [`Providers`](src/app/providers.tsx) (`"use client"`), which mounts `ApolloProvider`, `<Toaster />`, and `<ProtectedRoute>`. Dashboard routes share [`DashboardLayout`](src/app/(dashboard)/layout.tsx).
- **Components (`src/components/`):**
  - `custom/auth/` — `AuthShowcase`, `LoginForm`, `SignUpForm`, `ProtectedRoute`.
  - `custom/sidebars/` & `popUps/` — `LeftSideBar` (responsive desktop sidebar / mobile bottom bar, polls `GET_UNREAD_NOTIFICATIONS_COUNT` every 20s), `RightSideBar`, `SidebarContact`, `FollowersPopUp`, `MessagePopUp`, `NotificationsPopUp`, `Searching`, `SearchPopUp`.
  - `custom/post/` & `custom/comment/` — `CreatePost`, `PostActionMenu`, `CommentSection`, `CommentItem`, `CollapsibleReplies`.
  - `custom/message/` — `MessageContainer`, `MessagePageCommponents` (`Avatar`, `MessageBubble`, `ChatHeader`).
  - `modal/` — `PostDetailModal`, `ChatroomDetailModal`, `CreateGroupModal`, `MessageImageModal`.
  - `shared/` & `skeleton/` — `PostDisplay`, `ReactionBar`, `GoogleOAuth`, `GitHubOAuth`, `InputField`, `Logo`, `Modal`, and skeleton loaders.
  - `ui/` — Radix + Tailwind primitives (`avatar`, `badge`, `button`, `card`, `checkbox`, `dialog`, `input`, `label`, `separator`, `skeleton`, `sonner`, `switch`, `textarea`).
- **Custom Hooks (`src/hooks/`):** Domain hooks encapsulate Apollo queries/mutations/subscriptions and UI state (`auth/`, `chatroom/`, `comment/`, `message/`, `post/`, `user/`, plus shared `useCloudinaryImageUpload` and `useDebounce`).
- **Validation & Error Handling:** Zod schemas in `src/validator/` validate auth and reset forms; GraphQL and upload errors surface via inline field errors and Sonner toasts.

---

## 4. Apollo Client and GraphQL

Configured in [`apolloClient.ts`](apolloClient.ts):

- **Endpoint Resolution:**
  - **Browser:** Uses `NEXT_PUBLIC_API_URL` or defaults to same-origin `"/api/graphql"`. WebSockets use `NEXT_PUBLIC_WS_URL` or derive `ws(s)://${window.location.host}/api/graphql`.
  - **Server (SSR):** Uses `process.env.BACKEND_URL` (Vercel service binding) + `"/api/graphql"` when available, falling back to `NEXT_PUBLIC_API_URL` or `"http://localhost:5000/api/graphql"`.
- **HTTP Pipeline (`ApolloLink.from([authLink, afterwareLink, httpLink])`):**
  - `httpLink`: Sends `credentials: "include"` so `httpOnly` `accessToken` and `refreshToken` cookies accompany every request.
  - `authLink`: Attaches `Authorization: Bearer <accessToken>` from `useUserStore` when present in memory.
  - `afterwareLink`: Reads refreshed `x-access-token` response headers (set by `GraphQLAuthGuard` during token rotation) and updates `useUserStore`.
- **WebSocket Link (`graphql-ws`):**
  - Instantiated in the browser only (`typeof window !== "undefined"`), with `retryAttempts: 5` and `connectionParams` supplying `Authorization: Bearer <accessToken>` when present (cookies are also sent on upgrade).
  - `ApolloLink.split` routes `subscription` operations to `wsLink` and `query`/`mutation` operations to `httpPipeline`.
- **Cache:** Uses `InMemoryCache()`.

---

## 5. GraphQL Code Generation

Configured in [`codegen.ts`](codegen.ts):

- **Schema Source:** `../backend/src/schema.gql`
- **Operation Documents:** `src/graphql/**/*.ts` (`queries/`, `mutations/`, `subscriptions/`)
- **Output (`src/gql/`):** Uses the `client` preset (`@graphql-codegen/client-preset`) to generate `graphql.ts`, `gql.ts`, `fragment-masking.ts`, and `index.ts`.
- **Usage:** Runtime operations in `src/graphql/**` are written with `gql`, and hooks/components import generated types from `@/gql/graphql` (e.g., `UpdateProfileMutation`, `GetUserProfileQuery`).
- **Scripts:** `npm run codegen` runs `graphql-codegen --watch --verbose` (watch mode). For a one-shot run, execute `npx graphql-codegen`.

---

## 6. State Management

Zustand (`src/store/`) manages client-side session, UI, and chatroom list state, while Apollo `InMemoryCache` manages normalized GraphQL query results:

| Store | File | State | Actions |
| --- | --- | --- | --- |
| `useUserStore` | [`src/store/userStore.ts`](src/store/userStore.ts) | `user`, `accessToken`, `usersToFollow` | `setUser`, `setAccessToken`, `clearAuth`, `setUsersToFollow`, `removeUserFromToFollow` |
| `useGeneralStore` | [`src/store/generalStore.ts`](src/store/generalStore.ts) | `isCollapsed`, `showPopup`, `isMobile`, `selectedPopUp`, `selectedPost` | `setShowPopup`, `setIsCollapsed`, `setMobile`, `setSelectedPopUp`, `setSelectedPost`, `setPostComment`, `setReplayComment` (optimistic `temp-*` comments/replies) |
| `userMessageStore` | [`src/store/messageStore.ts`](src/store/messageStore.ts) | `selectedChatRoomId`, `selectedChatroomMeta`, `chatrooms`, `isChatroomsLoading` | `setSelectedChatRoomId`, `setSelectedChatroomMeta`, `setChatrooms`, `upsertChatroom`, `setChatroomsLoading`, `clearChatrooms` |

---

## 7. Application Features

- **Authentication & Protected Routes:** `ProtectedRoute` allows `/auth`, `/auth/resetpassword`, and `/auth/verify`, hydrates session via `GET_CURRENT_USER` (`getme`), and redirects unauthenticated visitors to `/auth?redirectTo=...`.
- **Social Feed:** Infinite scroll (`IntersectionObserver`) over `GET_POSTS` with `"For you"` and `"Following"` tabs, multi-image carousels (`react-slick`), and `PostActionMenu` (edit, delete, save/unsave, report, not interested).
- **Reactions & Comments:** Hover reaction picker (`LIKE`, `LOVE`, `HAHA`, `WOW`, `SAD`) and nested collapsible comment threads with optimistic UI updates.
- **Profiles & Follow Requests:** Public/private account badges, follow/unfollow/cancel-request actions, inline accept/decline follow requests in `NotificationsPopUp`, and a disabled 2FA `"Coming Soon"` toggle in `/profile/edit`.
- **Real-Time Messaging & Presence:** Direct and group chats (`CREATE_CHATROOM`, `ADD_USERS_TO_CHATROOM`), `NEW_MESSAGE_SUBSCRIPTION`, `USER_STARTED_TYPING_SUBSCRIPTION` / `USER_STOPPED_TYPING_SUBSCRIPTION` (with 2s auto-stop), and `USER_ONLINE_SUBSCRIPTION` / `USER_DISCONNECT_SUBSCRIPTION` (`useUserPresence`).
- **Theme:** Dark mode enforced on `<html>` (`className="dark"`) with `next-themes` installed.

---

## 8. File Uploads (Cloudinary)

Images are uploaded **directly from the browser to Cloudinary** (they do not pass through the NestJS backend):

- Implemented in [`src/lib/uploadFile.ts`](src/lib/uploadFile.ts) (`uploadImageToCloudinary`) and [`src/hooks/useCloudinaryImageUpload.ts`](src/hooks/useCloudinaryImageUpload.ts).
- Validates file presence, MIME type (`image/jpeg`, `image/png`, `image/gif`, `image/webp`, `image/svg+xml`), and size (`<= 10 MB` by default; `5 MB` for group avatars).
- Sends an `XMLHttpRequest` `POST` to `https://api.cloudinary.com/v1_1/${cloudName}/image/upload` with `upload_preset` and tracks upload progress.
- **Required public env vars:** `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` and `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET` (unsigned preset). **Never** expose a Cloudinary API secret or private API key in `NEXT_PUBLIC_*` variables (`NEXT_PUBLIC_CLOUDINARY_API_KEY` is not used).

---

## 9. Installation, Scripts & Deployment

### Prerequisites
- **Node.js `22+`** (`node:22-alpine` in `Dockerfile`, Node 22 in CI)

### Installation & Local Development

```bash
cd frontend
npm install --legacy-peer-deps
```

Create `.env.local` for local standalone development:

```bash
NEXT_PUBLIC_API_URL=http://localhost:5000/api/graphql
NEXT_PUBLIC_WS_URL=ws://localhost:5000/api/graphql
NEXT_PUBLIC_API_BASE_URL=http://localhost:5000/api
NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME=your_cloud_name
NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET=your_unsigned_preset
```

### Scripts (`frontend/package.json`)

```bash
npm run dev       # next dev --turbopack
npm run build     # next build --turbopack
npm run start     # next start
npm run lint      # eslint
npm test          # vitest run
npm run codegen   # graphql-codegen --watch --verbose
```

### Docker & Vercel Deployment

- **Docker:** [`frontend/Dockerfile`](Dockerfile) builds a multi-stage standalone Next.js image (`output: "standalone"`), passing `NEXT_PUBLIC_*` build arguments at build time and running as unprivileged user `nextjs`.
- **Vercel:** Configured via root [`vercel.json`](../vercel.json) (`root: "frontend"`, `framework: "nextjs"`, with `BACKEND_URL` service binding). When `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_API_BASE_URL` are omitted, client requests default to same-origin `/api/graphql` and `/api`.
