# Social_Hub Backend

NestJS 11 GraphQL & REST API server for Social_Hub — built with **Apollo Server 4** (code-first GraphQL), **CQRS** (`@nestjs/cqrs`), **EventEmitter2**, **Prisma ORM 6** (PostgreSQL), and **Redis** (`ioredis` + `graphql-redis-subscriptions`).

---

## Table of Contents

1. [Backend Overview](#1-backend-overview)
2. [Backend Project Structure & Component Architecture](#2-backend-project-structure--component-architecture)
3. [CQRS and Event-Driven Architecture](#3-cqrs-and-event-driven-architecture)
4. [Authentication and Security](#4-authentication-and-security)
5. [Domain Module Documentation](#5-domain-module-documentation)
6. [GraphQL API & REST Reference](#6-graphql-api--rest-reference)
7. [Redis Architecture](#7-redis-architecture)
8. [Database Documentation & ER Diagram](#8-database-documentation--er-diagram)
9. [Running and Testing the Backend](#9-running-and-testing-the-backend)

---

## 1. Backend Overview

- **NestJS Application Architecture:** Modular dependency-injected architecture rooted in [`AppModule`](src/app.module.ts) and bootstrapped in [`src/main.ts`](src/main.ts) with global prefix `/api`, `ValidationPipe`, `LoggingInterceptor`, `cookie-parser`, CORS, and graceful shutdown hooks.
- **GraphQL Code-First & Apollo Server 4:** Configured via `GraphQLModule.forRootAsync` (`ApolloDriver`) at **`/api/graphql`**. In non-production environments, SDL is emitted to [`src/schema.gql`](src/schema.gql) and GraphQL Playground is enabled; in production (`NODE_ENV=production`), `autoSchemaFile: true` builds the schema in memory and Playground is disabled.
- **Prisma ORM & PostgreSQL:** Global [`PrismaModule`](src/prisma/prisma.module.ts) / [`PrismaService`](src/prisma/prisma.service.ts) manages connection pooling with retry-on-boot (`5` attempts, `2000ms` delay) and transactions (including `pg_advisory_xact_lock` for DM deduplication).
- **Redis Integration:** Global [`RedisModule`](src/redis/redis.module.ts) / [`RedisService`](src/redis/redis.service.ts) backs [`RateLimitGuard`](src/common/guards/rate-limit.guard.ts), while [`src/pubsub.ts`](src/pubsub.ts) exports a [`LazyRedisPubSub`](src/pubsub.ts) singleton (`redisPubSub`) that lazily and independently initializes `publisher` and `subscriber` `ioredis` clients for GraphQL subscriptions.
- **CQRS & Event-Driven Processing:** Resolvers delegate state changes to `CommandBus` and reads to `QueryBus`. Handlers emit domain events via `EventEmitter2` for asynchronous/decoupled side effects (emails, notifications, and `lastSeenAt` updates).

---

## 2. Backend Project Structure & Component Architecture

```text
backend/
├── prisma/
│   ├── schema.prisma               # Authoritative PostgreSQL schema (14 models, 4 enums)
│   ├── migrations/                 # 9 versioned SQL migrations
│   └── seed.ts                     # Idempotent development seed script
├── src/
│   ├── auth/                       # Registration, login, OAuth (Google/GitHub), email verification, password reset
│   ├── user/                       # Profiles, follow/unfollow, follow requests, search, suggestions, presence
│   ├── post/                       # Posts, images, feeds, reactions, save/report/not-interested actions
│   ├── comment/                    # Top-level comments, nested replies, cursor pagination
│   ├── notification/               # Notification creation, paginated feed, unread counts, read tracking
│   ├── message/                    # Direct/group messages, typing indicators, newMessage subscription
│   ├── chatroom/                   # Chatroom creation (DM advisory lock & groups), membership, detail
│   ├── mail/                       # Nodemailer SMTP service for auth & security emails
│   ├── token/                      # JWT extraction & validation for HTTP and WebSocket connections
│   ├── prisma/                     # @Global() PrismaService
│   ├── redis/                      # @Global() RedisService & dynamic TLS configuration
│   ├── common/                     # @RateLimit() decorator, GraphQLAuthGuard, RateLimitGuard, LoggingInterceptor
│   ├── types/                      # GraphQL ObjectTypes, enums, and DTOs
│   ├── utils/                      # issueToken, security validation, verification tokens, HTML email templates
│   ├── app.module.ts               # Root module & GraphQL/WebSocket setup
│   ├── app.controller.ts           # GET /api and GET /api/health
│   ├── pubsub.ts                   # LazyRedisPubSub singleton (lazy publisher + subscriber)
│   ├── vercel-paths.ts             # Vercel multi-service NODE_PATH helper
│   └── main.ts                     # Express/NestJS bootstrap
└── test/                           # Jest E2E test suite
```

Each domain module follows a consistent internal layout: `*.module.ts`, `*.resolver.ts` (and `auth.controller.ts` for OAuth REST callbacks), `dto.ts`, `commands/`, `query/`, `handlers/` (or `handler/`), `event/`, and `types/`.

### Backend UML Component Diagram

```mermaid
flowchart TB
  AppModule["AppModule (/api/graphql, graphql-ws)"]

  subgraph DomainModules["Domain Modules"]
    Auth["AuthModule (AuthResolver, AuthController)"]
    User["UserModule (UserResolver)"]
    Post["PostModule (PostResolver)"]
    Comment["CommentModule (CommentResolver)"]
    Notif["NotificationModule (NotificationResolver, NotificationService)"]
    Msg["MessageModule (MessageResolver)"]
    Room["ChatroomModule (ChatroomResolver)"]
  end

  subgraph SupportModules["Shared & Global Infrastructure"]
    CQRS["@nestjs/cqrs (CommandBus, QueryBus)"]
    EE["EventEmitter2"]
    Guards["GraphQLAuthGuard & RateLimitGuard"]
    Token["TokenModule (TokenService)"]
    Mail["MailModule (MailService)"]
    Prisma["@Global() PrismaModule (PrismaService)"]
    Redis["@Global() RedisModule (RedisService) + redisPubSub"]
  end

  AppModule --> DomainModules
  DomainModules --> CQRS
  DomainModules --> Guards
  CQRS --> Prisma
  CQRS --> EE
  Guards --> Token
  Guards --> Redis
  Auth --> Mail
  EE --> Mail
  EE --> Notif
  EE --> Prisma
  Msg --> Redis
  Room --> Redis
  AppModule --> Token
  AppModule --> Redis
```

---

## 3. CQRS and Event-Driven Architecture

GraphQL resolvers never embed business or persistence logic directly. Instead:
1. **Resolvers** validate inputs via `ValidationPipe`, apply guards (`GraphQLAuthGuard` / `RateLimitGuard`), and dispatch a `Command` or `Query` via `CommandBus` or `QueryBus`.
2. **Command/Query Handlers** execute domain rules, authorization checks (e.g., private-account visibility), and Prisma queries/transactions.
3. **Domain Events** are emitted through `EventEmitter2` (`@OnEvent(...)` listeners) to decouple primary mutations from emails, notifications, and presence persistence.

```mermaid
flowchart LR
  Client["Client GraphQL Operation"] --> Guard["GraphQLAuthGuard / RateLimitGuard"]
  Guard --> Resolver["GraphQL Resolver"]
  Resolver -->|State Change| CmdBus["CommandBus"]
  Resolver -->|Read| QryBus["QueryBus"]
  CmdBus --> CmdHandler["CommandHandler"]
  QryBus --> QryHandler["QueryHandler"]
  CmdHandler --> Prisma[("PrismaService / PostgreSQL")]
  QryHandler --> Prisma
  CmdHandler -->|eventEmitter.emit| EE["EventEmitter2"]
  EE --> EvHandler["@OnEvent Handler"]
  EvHandler --> Mail["MailService (SMTP)"]
  EvHandler --> Notif["NotificationService (Prisma)"]
  EvHandler --> Prisma
```

### Implemented `EventEmitter2` Events

| Event Name | Payload / Class | Emitter | `@OnEvent` Handler & Side Effect |
| --- | --- | --- | --- |
| `verification.token` | `VerificationTokenEvent` | `RegisterHandler` | `VerificationTokenEventHandler` sends verification email via `MailService` |
| `user.verified` | `EmailConfirmedEvent` | `VerifyEmailHandler` | `EmailConfirmedEventHandler` sends confirmation email via `MailService` |
| `resetpasswordsent.token` | `ForgotPasswordEvent` | `ForgotPasswordHandler` | `ForgotPasswordEventHandler` sends password reset code via `MailService` |
| `password.reset` | `ResetPasswordEvent` shape | `ResetPasswordHandler` | `ResetPasswordEventHandler` sends reset confirmation email via `MailService` |
| `auth.login` | `LoginEvent` | `LoginHandler` | `LoginEventHandler` creates `NotificationType.LOGIN` record (IP + user agent) |
| `user.followed` | `NewFollowerEvent` | `FollowUserHandler`, `AcceptFollowRequestHandler` | `NewFollowerEventHandler` calls `NotificationService.newFollower` |
| `user.disconnected` | `UserDisconnectedEvent` | `graphql-ws` `onDisconnect` | `UserDisconnectedEventHandler` (`async: true`) updates `User.lastSeenAt` |
| `post.reacted` | `PostReactionEvent` | `AddReactionHandler` | `PostReactionEventHandler` calls `NotificationService.reactionOnPost` |
| `post.deleted` | `PostDeletedEvent` | `DeletePostHandler` | `PostDeletedEventHandler` calls `NotificationService.postDeleted` |
| `comment.created` | `CommentCreatedEvent` | `CreateCommentHandler` | `CommentCreatedEventHandler` calls `NotificationService.commentOnPost` |
| `comment.replyCreated` | `ReplyCreatedEvent` | `CreateCommentHandler` | `ReplyCreatedEventHandler` calls `NotificationService.replyOnComment` |

---

## 4. Authentication and Security

- **Password Hashing:** `RegisterHandler` and `ResetPasswordHandler` hash passwords with `bcrypt.hash(..., 10)`; `LoginHandler` verifies with `bcrypt.compareSync`.
- **JWT Access & Refresh Tokens (`src/utils/issueToken.ts`):**
  - Access token (`1h`, `{ sub, email, firstname }`) and refresh token (`15d`).
  - Both are set as `httpOnly` cookies (`accessToken`, `refreshToken`) with `path: '/'`, `secure: isProduction`, and `sameSite: isProduction ? 'none' : 'lax'`.
  - Refresh tokens are hashed with **SHA-256** (`hashRefreshToken`) before persistence in `Credential.refreshToken`.
- **Refresh-Token Rotation & Reuse Detection (`GraphQLAuthGuard`):**
  - Checks `Authorization: Bearer <token>`, then `accessToken` / `access_token` cookies, then `x-refresh-token` / `refresh-token` headers, then `refreshToken` / `refresh_token` cookies.
  - On refresh (`renewSessionWithRefresh`), compares `hashRefreshToken(refreshToken)` with `Credential.refreshToken`. A mismatch or missing stored hash immediately clears `Credential.refreshToken = null` in PostgreSQL, clears both cookies, and throws `UnauthorizedException`.
  - Valid rotation issues new cookies and exposes `x-access-token` and `x-refresh-token` headers (captured by Apollo Client's `afterwareLink`).
- **WebSocket Authentication (`src/app.module.ts` & `src/token/token.service.ts`):**
  - `graphql-ws` `onConnect` checks `connectionParams` (`Authorization`, `authorization`, `token`, `x-access-token`) and falls back to `accessToken` / `access_token` cookies on the upgrade request.
  - **Only access tokens are accepted for WebSocket connections** — refresh tokens are never accepted on `onConnect`.
- **Rate Limiting (`RateLimitGuard` + `@RateLimit`):**
  - Redis-backed pipeline (`INCR` + `TTL` + `EXPIRE`), keyed by `ratelimit:<handler>:<userId>:<clientIp>`, failing open if Redis is unavailable.
  - Applied in `AuthResolver`: `register` (`5 / 60s`), `login` (`5 / 60s`), `forgotPassword` (`3 / 60s`), `resetPassword` (`5 / 60s`).
- **Production Secret & HTTP Hardening (`src/utils/security.ts`, `src/main.ts`):**
  - `validateProductionEnvironment` blocks startup in `NODE_ENV=production` if `DATABASE_URL`, `REDIS_URL`, `ACCESS_TOKEN_SECRET`, or `REFRESH_TOKEN_SECRET` is missing, `< 32` chars, or matches `INSECURE_SECRETS`.
  - Sets `trust proxy` (`TRUST_PROXY ?? '1'`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `X-XSS-Protection: 0`, and `Strict-Transport-Security` in production.
  - **Two-Factor Authentication (2FA):** `Credential` has `twoFactorEnabled` and `twoFactorSecret` fields, and `UpdateUserHandler` / frontend settings treat 2FA as not yet implemented ("Coming Soon").
- **Private Account Visibility:** `GetUserHandler`, `GetPostsHandler`, `GetPostHandler`, `GetPostCommentsHandler`, and `GetCommentRepliesHandler` enforce that private users' posts/comments are visible only to the owner or `Follower` records with `status: ACCEPTED`.

### Authentication Sequence Diagrams

#### 1. Email/Password Registration

```mermaid
sequenceDiagram
  actor User
  participant FE as Next.js / Apollo
  participant Guard as RateLimitGuard (5/60s)
  participant Res as AuthResolver
  participant Handler as RegisterHandler
  participant DB as PostgreSQL (Prisma)
  participant EE as EventEmitter2
  participant Mail as MailService (SMTP)

  User->>FE: Submit register form
  FE->>Guard: POST /api/graphql (register)
  Guard->>Res: Allowed
  Res->>Handler: CommandBus.execute(RegisterCommand)
  Handler->>DB: Check email uniqueness & bcrypt.hash(password, 10)
  Handler->>DB: Create User + Credential (verificationToken, expiry)
  Handler->>EE: emit('verification.token', VerificationTokenEvent)
  EE-->>Mail: Send 6-digit verification email
  Handler->>DB: issueToken -> store SHA-256(refreshToken)
  Handler-->>FE: UserResponse + Set-Cookie (accessToken, refreshToken)
```

#### 2. Email/Password Login

```mermaid
sequenceDiagram
  actor User
  participant FE as Next.js / Apollo
  participant Guard as RateLimitGuard (5/60s)
  participant Handler as LoginHandler
  participant DB as PostgreSQL (Prisma)
  participant EE as EventEmitter2
  participant Notif as NotificationService

  User->>FE: Submit credentials
  FE->>Guard: POST /api/graphql (login)
  Guard->>Handler: CommandBus.execute(LoginCommand)
  Handler->>DB: Find User + Credential
  Handler->>Handler: bcrypt.compareSync(password, passwordHash)
  Handler->>DB: issueToken -> store SHA-256(refreshToken)
  Handler->>EE: emit('auth.login', LoginEvent(userId, ip, ua))
  EE-->>Notif: Create Notification(type=LOGIN)
  Handler-->>FE: UserResponse + Set-Cookie (accessToken, refreshToken)
```

#### 3. Refresh-Token Rotation & Reuse Detection

```mermaid
sequenceDiagram
  participant FE as Apollo Client
  participant Guard as GraphQLAuthGuard
  participant DB as PostgreSQL (Prisma)

  FE->>Guard: POST /api/graphql (expired accessToken + refreshToken cookie)
  Guard->>Guard: Verify accessToken fails -> verify refreshToken JWT
  Guard->>DB: Load User + Credential.refreshToken
  alt Stored hash matches SHA-256(refreshToken)
    Guard->>DB: issueToken -> overwrite Credential.refreshToken with new SHA-256 hash
    Guard-->>FE: Proceed + Set-Cookie (new tokens) + x-access-token / x-refresh-token headers
  else Hash mismatch or null (reuse detected)
    Guard->>DB: Clear Credential.refreshToken = null
    Guard-->>FE: Clear cookies + 401 UnauthorizedException
  end
```

#### 4. Google / GitHub OAuth 2.0

```mermaid
sequenceDiagram
  actor User
  participant FE as Next.js (/auth)
  participant Ctrl as AuthController (/api/auth/*)
  participant Provider as Google / GitHub OAuth
  participant Handler as Google/GithubOAuthHandler
  participant DB as PostgreSQL (Prisma)

  User->>FE: Click Google/GitHub button
  FE->>Ctrl: GET /api/auth/google (or /github)
  Ctrl-->>User: 302 Redirect to OAuth provider
  User->>Provider: Authorize app
  Provider-->>Ctrl: GET /api/auth/*/callback?code=...
  Ctrl->>Handler: CommandBus.execute(OAuthCommand)
  Handler->>Provider: Exchange code for access token & profile
  Handler->>DB: Upsert User + Credential (googleId / githubId, verified=true)
  Handler->>DB: issueToken -> store SHA-256(refreshToken)
  Handler-->>User: Set-Cookie (httpOnly tokens) + 302 Redirect /auth/social-callback
  User->>FE: /auth/social-callback hydrates session via GetMe
```

#### 5. Email Verification & Password Reset

```mermaid
sequenceDiagram
  actor User
  participant FE as Next.js
  participant Res as AuthResolver
  participant Handler as Verify / Forgot / Reset Handler
  participant DB as PostgreSQL (Prisma)
  participant EE as EventEmitter2
  participant Mail as MailService

  Note over User,Mail: Email Verification (authenticated)
  User->>FE: Enter code at /auth/verify
  FE->>Res: mutation verifyEmail(token) [GraphQLAuthGuard]
  Res->>Handler: VerifyEmailHandler checks token & expiry
  Handler->>DB: Set User.verified=true, clear verificationToken
  Handler->>EE: emit('user.verified') -> MailService sends confirmation

  Note over User,Mail: Password Reset (rate-limited: 3/60s forgot, 5/60s reset)
  User->>FE: Request reset at /auth/resetpassword
  FE->>Res: mutation forgotPassword(email) [RateLimitGuard]
  Res->>Handler: ForgotPasswordHandler saves resetToken + expiry
  Handler->>EE: emit('resetpasswordsent.token') -> MailService sends reset code
  User->>FE: Submit code + newPassword
  FE->>Res: mutation resetPassword(token, newPassword) [RateLimitGuard]
  Res->>Handler: ResetPasswordHandler hashes password (bcrypt, 10)
  Handler->>DB: Update passwordHash, clear resetToken, issueToken
  Handler->>EE: emit('password.reset') -> MailService sends confirmation
```

---

## 5. Domain Module Documentation

- **Authentication (`src/auth/`):** `AuthResolver` (`getme`, `register`, `login`, `verifyEmail`, `forgotPassword`, `resetPassword`, `logout`) + `AuthController` (`/api/auth/google`, `/api/auth/github` and callbacks). Handlers: `RegisterHandler`, `LoginHandler`, `GoogleOAuthHandler`, `GithubOAuthHandler`, `VerifyEmailHandler`, `ForgotPasswordHandler`, `ResetPasswordHandler`, `GetCurrentUserHandler`.
- **User (`src/user/`):** `UserResolver` covering profiles (`GetUser`, `UpdateUser`), social graph (`followUser`, `UnfollowUser`, `acceptFollowRequest`, `rejectFollowRequest`, `cancelFollowRequest`, `getPendingFollowRequests`, `GetFollowers`, `GetFollowing`, `GetUsersToFollow`, `SearchUsers`), chat lists (`GetChatUsers`, `GetUserChatrooms`), and presence subscriptions (`userOnline`, `userDisconnect`).
- **Posts (`src/post/`):** `PostResolver` covering `createPost`, `editPost`, `deletePost` (soft delete via `deletedAt`), `getPosts` (`forYou` / `following` cursor pagination), `getPost`, `addReaction`, `removeReaction`, `savePost`, `unsavePost`, `reportPost`, and `notInterestedPost`.
- **Comments (`src/comment/`):** `CommentResolver` covering `createComment` (top-level or nested `parentId`), `postComments`, and `commentReplies` with cursor pagination (`first`, `after`) and nested reply depth limits.
- **Notifications (`src/notification/`):** `NotificationResolver` (`notifications`, `unreadNotificationsCount`, `markNotificationAsRead`, `markAllNotificationsAsRead`) backed by `GetNotificationsHandler`, `GetUnreadCountHandler`, and `NotificationService`.
- **Messaging & Chatrooms (`src/message/`, `src/chatroom/`):** `MessageResolver` (`createMessageMutation`, `messagesBetweenUsers`, `userStartedTypingMutation`, `userStoppedTypingMutation`, and subscriptions `newMessage`, `userStartedTyping`, `userStoppedTyping`) and `ChatroomResolver` (`createChatroomMutation`, `addUserToChatroomMutation`, `chatroomDetail`, and subscriptions `chatroomCreated`, `userAddedToChatroom`). Direct chatroom creation uses `pg_advisory_xact_lock` to prevent duplicates.
- **Mail (`src/mail/`):** `MailService` wraps Nodemailer (`GMAIL_HOST`, `GMAIL_PORT`, `GMAIL_USER`, `GMAIL_PASSWORD`) and renders HTML templates via `substituteHtml` for verification, verification confirmation, password reset, and password reset confirmation emails.

### Social Feed Sequence Diagram

```mermaid
sequenceDiagram
  actor User
  participant FE as Next.js / Apollo
  participant Guard as GraphQLAuthGuard
  participant Res as PostResolver / CommentResolver
  participant Bus as CommandBus
  participant Handler as CreatePost / AddReaction / CreateComment
  participant DB as PostgreSQL (Prisma)
  participant EE as EventEmitter2
  participant Notif as NotificationService

  User->>FE: Create post / react / comment
  FE->>Guard: POST /api/graphql
  Guard->>Res: Authenticated user
  Res->>Bus: dispatch Command
  Bus->>Handler: Execute business logic
  Handler->>DB: Persist Post (+ PostImage) / Reaction / Comment
  opt Secondary notification applicable
    Handler->>EE: emit('post.reacted' | 'comment.created' | 'comment.replyCreated')
    EE-->>Notif: Persist Notification for recipient
  end
  Handler-->>FE: Return created/updated result
```

### Realtime Messaging Sequence Diagram

```mermaid
sequenceDiagram
  actor Sender
  actor Receiver
  participant AppMod as graphql-ws (onConnect)
  participant MsgRes as MessageResolver
  participant Handler as CreateMessageHandler
  participant DB as PostgreSQL (Prisma)
  participant Redis as RedisPubSub

  Receiver->>AppMod: WebSocket connect (accessToken cookie or connectionParams)
  AppMod->>AppMod: Validate accessToken (rejects refresh tokens)
  AppMod->>Redis: Publish userOnline.{receiverId}
  Receiver->>MsgRes: Subscribe newMessage(chatroomId) & userStartedTyping

  Sender->>MsgRes: mutation userStartedTypingMutation(chatroomId)
  MsgRes->>DB: Verify ChatroomUser membership
  MsgRes->>Redis: Publish userStartedTyping.{chatroomId} (transient)
  Redis-->>Receiver: Deliver typing event (filter: member & not sender)

  Sender->>MsgRes: mutation createMessageMutation(chatroomId, content, imageUrl)
  MsgRes->>Handler: CommandBus.execute(CreateMessageCommand)
  Handler->>DB: Verify membership & persist Message (permanent)
  MsgRes->>Redis: Publish newMessage.{chatroomId} (transient fanout)
  Redis-->>Receiver: Deliver newMessage (filter: ChatroomUser member)
```

---

## 6. GraphQL API & REST Reference

- **GraphQL Endpoint:** `POST /api/graphql` (HTTP) and `WS /api/graphql` (`graphql-ws` subscriptions).
- **GraphQL Playground:** Enabled at `/api/graphql` only when `NODE_ENV !== 'production'`.
- **REST Endpoints:**
  - `GET /api` — Basic service greeting (`AppController.getHello`).
  - `GET /api/health` — Database connectivity check (`SELECT 1` via Prisma); returns `200` (`healthy`) or `503` (`unhealthy`).
  - `GET /api/auth/google`, `GET /api/auth/google/callback`, `GET /api/auth/github`, `GET /api/auth/github/callback` — OAuth 2.0 browser redirects and callbacks.

### Queries

| Operation | Arguments | Return Type | Auth |
| --- | --- | --- | --- |
| `getme` | — | `UserDto!` | `GraphQLAuthGuard` |
| `GetUser` | `userId: String!` | `UserProfileDto!` | `GraphQLAuthGuard` |
| `GetUsersToFollow` | `getUsersToFollow: GetUsersToFollow!` | `GetUsersToFollowDto!` | `GraphQLAuthGuard` |
| `GetFollowers` | `getFollowers: GetFollowersInput!` | `GetFollowersDto!` | `GraphQLAuthGuard` |
| `GetFollowing` | `getFollowing: GetFollowersInput!` | `GetFollowersDto!` | `GraphQLAuthGuard` |
| `SearchUsers` | `searchUsersInput: SearchUsersInput!` | `SearchUsersResultDto!` | `GraphQLAuthGuard` |
| `getPendingFollowRequests` | — | `[UserDto!]!` | `GraphQLAuthGuard` |
| `GetChatUsers` | — | `GetChatUsersResponse!` | `GraphQLAuthGuard` |
| `GetUserChatrooms` | — | `GetUserChatroomsResponse!` | `GraphQLAuthGuard` |
| `getPosts` | `take: Float!, cursor?: String, feedType?: String` | `PaginatedPostsDto!` | `GraphQLAuthGuard` |
| `getPost` | `postId: String!` | `GetPostType!` | Optional auth + private check |
| `postComments` | `postId: String!, first?: Int, after?: String, directRepliesLimit?: Int, secondLevelLimit?: Int` | `PostCommentsConnectionDto!` | Optional auth + private check |
| `commentReplies` | `commentId: String!, first?: Int, after?: String, includeChildren?: Boolean, secondLevelLimit?: Int` | `CommentRepliesConnectionDto!` | Optional auth + private check |
| `notifications` | `cursor?: String, take?: Int` | `[NotificationDto!]!` | `GraphQLAuthGuard` |
| `unreadNotificationsCount` | — | `Int!` | `GraphQLAuthGuard` |
| `messagesBetweenUsers` | `otherUserId?: String, limit?: Int, offset?: Int` | `[MessageDto!]!` | `GraphQLAuthGuard` |
| `chatroomDetail` | `chatroomId?: String, otherUserId?: String` | `ChatroomDetailDto!` | `GraphQLAuthGuard` |

### Mutations

| Domain | Operation | Auth / Rate Limit |
| --- | --- | --- |
| **Auth** | `register`, `login`, `forgotPassword`, `resetPassword` | `RateLimitGuard` (`5/60s`, `forgotPassword` `3/60s`) |
| **Auth** | `verifyEmail`, `logout` | `verifyEmail`: `GraphQLAuthGuard`; `logout`: clears cookies (and DB token if authenticated) |
| **User** | `followUser`, `UnfollowUser`, `acceptFollowRequest`, `rejectFollowRequest`, `cancelFollowRequest`, `UpdateUser` | `GraphQLAuthGuard` |
| **Post** | `createPost`, `editPost`, `deletePost`, `savePost`, `unsavePost`, `reportPost`, `notInterestedPost`, `addReaction`, `removeReaction` | `GraphQLAuthGuard` |
| **Comment** | `createComment` | `GraphQLAuthGuard` |
| **Notification** | `markNotificationAsRead`, `markAllNotificationsAsRead` | `GraphQLAuthGuard` |
| **Message** | `createMessageMutation`, `userStartedTypingMutation`, `userStoppedTypingMutation` | `GraphQLAuthGuard` (+ room membership check) |
| **Chatroom** | `createChatroomMutation`, `addUserToChatroomMutation` | `GraphQLAuthGuard` (+ role/owner checks) |

### Subscriptions (`graphql-ws`)

| Operation | Arguments | Return Type | Authorization |
| --- | --- | --- | --- |
| `userOnline` | `userId: String!` | `UserPresenceDto` | `onConnect` access token + `filter` |
| `userDisconnect` | `userId: String!` | `UserPresenceDto` | `onConnect` access token + `filter` |
| `newMessage` | `chatroomId: String!, userId?: String` | `MessageDto` | `onConnect` + `ChatroomUser` membership filter |
| `userStartedTyping` | `chatroomId: String!, userId: String!` | `UserDto` | `onConnect` + `ChatroomUser` membership filter (excludes sender) |
| `userStoppedTyping` | `chatroomId: String!, userId: String!` | `UserDto` | `onConnect` + `ChatroomUser` membership filter (excludes sender) |
| `chatroomCreated` | `otherUserId: String!` | `MessageDto` | `onConnect` + `subscriberId === otherUserId` |
| `userAddedToChatroom` | `otherUserId: String!` | `ChatroomDto` | `onConnect` + `subscriberId === otherUserId` |

---

## 7. Redis Architecture

Redis is used **strictly for realtime PubSub fanout and rate-limiting counters** (not for response/entity caching):

- **Connection Lifecycle & TLS ([`src/redis/redis.service.ts`](src/redis/redis.service.ts), [`src/redis/redis.config.ts`](src/redis/redis.config.ts)):**
  - `RedisService` uses **lazy initialization** (no connection on module startup or `/api/health`): the `ioredis` client is created and connected only when `getClient()` is first called, with `lazyConnect: true`, `maxRetriesPerRequest: 3`, and backoff `Math.min(times * 150, 3000)` ms.
  - Concurrent `getClient()` calls during initial connection share a single in-flight connection promise to prevent duplicate clients, and subsequent requests reuse the existing connection (recreating only if the client reaches `end`).
  - `onModuleDestroy()` safely cleans up any initialized client (`quit()` for active connections with fallback to `disconnect()`, or `disconnect()` directly for pending/reconnecting clients so shutdown never triggers a new connection).
  - `buildRedisTlsOptions` enables TLS when `REDIS_TLS === 'true'` or `REDIS_URL` starts with `rediss://`, enforces `rejectUnauthorized: REDIS_TLS_REJECT_UNAUTHORIZED !== 'false'`, and sets SNI `servername` from `REDIS_TLS_SERVERNAME` or the URL hostname (when not an IP literal).
- **PubSub Clients ([`src/pubsub.ts`](src/pubsub.ts)):**
  - `LazyRedisPubSub` initializes `publisher` and `subscriber` `ioredis` connections **independently and lazily** only when a `publish()` or `subscribe()` / subscription iteration occurs (with single-flight coalescing for concurrent attempts per role).
  - Both clients preserve `retryStrategy: (times) => Math.min(times * 100, 3000)`, dynamic TLS configuration, and the custom JSON `reviver` (`reviveDates`) that restores ISO-8601 UTC strings to `Date` objects.
  - `AppModule.onModuleDestroy()` calls `redisPubSub.close()` to safely shut down any initialized PubSub clients.
- **Health Checks ([`src/app.controller.ts`](src/app.controller.ts)):**
  - `GET /api/health` checks PostgreSQL connectivity (`SELECT 1`) and never initializes or depends on Redis.
- **PubSub Channels:**
  - `userOnline.${userId}` — transient online presence event.
  - `userDisconnect.${userId}` — transient disconnect event (while `User.lastSeenAt` is persisted in PostgreSQL).
  - `newMessage.${chatroomId}` — transient fanout of a newly persisted `Message`.
  - `createChatroom.${otherUserId}` — transient notification of a new chatroom.
  - `userAddedtoChatroom.${otherUserId}` — transient notification when added to a group chatroom.
  - `userStartedTyping.${chatroomId}` / `userStoppedTyping.${chatroomId}` — purely transient typing indicators.
- **Rate Limiting (`RateLimitGuard`):** Uses `INCR` + `TTL` + `EXPIRE` pipelines on `ratelimit:${handlerName}:${userId}:${clientIp}` keys; fails open if Redis is unreachable.

---

## 8. Database Documentation & ER Diagram

- **Provider & ORM:** PostgreSQL 16 via Prisma ORM 6 ([`prisma/schema.prisma`](prisma/schema.prisma)).
- **Enums:** `ReactionType` (`LIKE`, `LOVE`, `HAHA`, `WOW`, `SAD`), `ChatroomRole` (`OWNER`, `ADMIN`, `MODERATOR`, `MEMBER`), `NotificationType` (`LOGIN`, `COMMENT_ON_POST`, `REPLY_ON_COMMENT`, `REACTION_ON_POST`, `NEW_FOLLOWER`, `POST_DELETED`, `FOLLOW_REQUEST`, `FOLLOW_ACCEPTED`), `FollowRequestStatus` (`PENDING`, `ACCEPTED`, `REJECTED`).
- **Key Constraints & Behaviors:**
  - `Follower`: `@@unique([followerId, followingId])`; `status` (`FollowRequestStatus`, default `ACCEPTED`) supports `PENDING`, `ACCEPTED`, and `REJECTED` follow requests for private accounts.
  - `ChatroomUser`: `@@unique([userId, chatroomId])`; tracks `role`, `joinedAt`, `lastReadAt` (for read receipts/unread counts), and `isMuted`.
  - `Reaction`: `@@unique([postId, createdById])` (one reaction per user per post).
  - `SavedPost` & `NotInterestedPost`: `@@unique([userId, postId])`.
  - **Soft Deletion:** `Post`, `Comment`, `Chatroom`, and `Message` include `deletedAt` (`DateTime?`). Queries filter `deletedAt: null`.
  - **Cascades vs. `SetNull`:** User/Post/Comment/Chatroom deletions cascade to owned child rows, while `Notification` keeps `actorId`, `postId`, `commentId`, and `reactionId` nullable with `onDelete: SetNull` (and cascades on `recipientId`).
- **Migrations (`prisma/migrations/`):** 9 SQL migrations evolving the schema from `init` through `User.isPrivate`, `PostImage`, `Notification`, and `20261120122025_add_follow_requests_and_post_actions`.
- **Seeding ([`prisma/seed.ts`](prisma/seed.ts)):** Idempotently resets and seeds 18 users (demo account `alex.rivera@socialhub.dev` / `Password123!`), followers across all 3 statuses, 32 posts with images, nested comments, all 5 reaction types, saved/reported/not-interested posts, all 8 notification types, and DM/group chatrooms with messages.

### Backend Domain Class Diagram

```mermaid
classDiagram
  class User {
    +String id
    +String firstname
    +String lastname
    +String email
    +Boolean verified
    +Boolean isPrivate
    +DateTime lastSeenAt
  }
  class Credential {
    +String id
    +String passwordHash
    +String refreshToken
    +Boolean twoFactorEnabled
    +String googleId
    +String githubId
  }
  class Follower {
    +String id
    +FollowRequestStatus status
  }
  class Post {
    +String id
    +String content
    +DateTime deletedAt
  }
  class PostImage {
    +String id
    +String url
  }
  class Comment {
    +String id
    +String content
    +String parentId
    +DateTime deletedAt
  }
  class Reaction {
    +String id
    +ReactionType type
  }
  class Notification {
    +String id
    +NotificationType type
    +Boolean isRead
    +Json metadata
  }
  class Chatroom {
    +String id
    +String name
    +Boolean isGroup
    +DateTime deletedAt
  }
  class ChatroomUser {
    +String id
    +ChatroomRole role
    +DateTime lastReadAt
    +Boolean isMuted
  }
  class Message {
    +String id
    +String content
    +String imageUrl
    +Boolean isEdited
    +DateTime deletedAt
  }
  class SavedPost
  class PostReport {
    +String reason
  }
  class NotInterestedPost

  User "1" -- "0..1" Credential
  User "1" -- "0..*" Follower : follower / following
  User "1" -- "0..*" Post
  Post "1" -- "0..*" PostImage
  Post "1" -- "0..*" Comment
  Comment "0..1" -- "0..*" Comment : replies
  Post "1" -- "0..*" Reaction
  User "1" -- "0..*" Notification : recipient / actor
  User "1" -- "0..*" ChatroomUser
  Chatroom "1" -- "0..*" ChatroomUser
  Chatroom "1" -- "0..*" Message
  User "1" -- "0..*" SavedPost
  Post "1" -- "0..*" SavedPost
  User "1" -- "0..*" PostReport
  Post "1" -- "0..*" PostReport
  User "1" -- "0..*" NotInterestedPost
  Post "1" -- "0..*" NotInterestedPost
```

### PostgreSQL Entity Relationship Diagram

```mermaid
erDiagram
  User {
    uuid id PK
    varchar firstname
    varchar lastname
    varchar bio
    string avatarUrl
    string email UK
    datetime lastSeenAt
    boolean verified
    boolean isPrivate
    datetime createdAt
    datetime updatedAt
  }

  Credential {
    uuid id PK
    string passwordHash
    boolean twoFactorEnabled
    string twoFactorSecret
    string refreshToken
    string verificationToken
    datetime verificationTokenExpiry
    string resetToken
    datetime resetTokenExpiry
    uuid userId UK,FK
    string googleId UK
    string facebookId UK
    string githubId UK
  }

  Follower {
    uuid id PK
    uuid followerId FK
    uuid followingId FK
    FollowRequestStatus status
    datetime createdAt
    datetime updatedAt
  }

  Post {
    uuid id PK
    string content
    datetime createdAt
    datetime updatedAt
    datetime deletedAt
    uuid createdById FK
  }

  PostImage {
    string id PK
    string url
    uuid postId FK
  }

  Comment {
    uuid id PK
    string content
    uuid postId FK
    uuid createdById FK
    uuid parentId FK
    datetime createdAt
    datetime updatedAt
    datetime deletedAt
  }

  Reaction {
    uuid id PK
    ReactionType type
    uuid postId FK
    uuid createdById FK
    datetime createdAt
    datetime updatedAt
  }

  SavedPost {
    uuid id PK
    uuid userId FK
    uuid postId FK
    datetime createdAt
  }

  PostReport {
    uuid id PK
    uuid reporterId FK
    uuid postId FK
    string reason
    datetime createdAt
  }

  NotInterestedPost {
    uuid id PK
    uuid userId FK
    uuid postId FK
    datetime createdAt
  }

  Notification {
    uuid id PK
    NotificationType type
    uuid recipientId FK
    uuid actorId FK
    uuid postId FK
    uuid commentId FK
    uuid reactionId FK
    json metadata
    boolean isRead
    datetime readAt
    datetime createdAt
  }

  Chatroom {
    uuid id PK
    string name
    boolean isGroup
    string avatarUrl
    uuid createdById FK
    datetime createdAt
    datetime updatedAt
    datetime deletedAt
  }

  ChatroomUser {
    uuid id PK
    uuid userId FK
    uuid chatroomId FK
    ChatroomRole role
    datetime joinedAt
    datetime lastReadAt
    boolean isMuted
  }

  Message {
    uuid id PK
    string content
    string imageUrl
    uuid userId FK
    uuid chatroomId FK
    boolean isEdited
    datetime createdAt
    datetime updatedAt
    datetime deletedAt
  }

  User ||--o| Credential : "has credential"
  User ||--o{ Follower : "follows (followerId)"
  User ||--o{ Follower : "followed by (followingId)"
  User ||--o{ Post : "authors"
  Post ||--o{ PostImage : "contains"
  Post ||--o{ Comment : "has"
  User ||--o{ Comment : "writes"
  Comment ||--o{ Comment : "replies (parentId)"
  Post ||--o{ Reaction : "receives"
  User ||--o{ Reaction : "gives"
  User ||--o{ SavedPost : "saves"
  Post ||--o{ SavedPost : "saved by"
  User ||--o{ PostReport : "reports"
  Post ||--o{ PostReport : "reported in"
  User ||--o{ NotInterestedPost : "hides"
  Post ||--o{ NotInterestedPost : "hidden by"
  User ||--o{ Notification : "receives (recipientId)"
  User ||--o{ Notification : "acts (actorId)"
  Post ||--o{ Notification : "context (postId)"
  Comment ||--o{ Notification : "context (commentId)"
  Reaction ||--o{ Notification : "context (reactionId)"
  User ||--o{ Chatroom : "creates"
  User ||--o{ ChatroomUser : "joins"
  Chatroom ||--o{ ChatroomUser : "has members"
  User ||--o{ Message : "sends"
  Chatroom ||--o{ Message : "contains"
```

---

## 9. Running and Testing the Backend

### Prerequisites
- **Node.js `22+`**, PostgreSQL 16, Redis 7

### Commands (`backend/package.json`)

```bash
cd backend
npm install
cp .env.example .env

# Prisma
npx prisma validate
npx prisma generate
npx prisma migrate deploy   # or: npx prisma db push (dev)
npm run seed                # ts-node --transpile-only prisma/seed.ts

# Run server
npm run start:dev           # Development watch mode
npm run build               # Compiles to dist/
npm run start:prod          # Runs node dist/main

# Tests & Quality
npm test                    # Jest unit & regression tests
npm run test:e2e            # Jest E2E suite (test/jest-e2e.json)
npm run test:cov            # Coverage report
npm run lint                # ESLint (note: runs with --fix)
```

### Health Check

```bash
curl http://localhost:5000/api/health
```
