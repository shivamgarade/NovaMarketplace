# QRAYO

Full-stack microservices online marketplace (**Cohort Online Marketplace** / MERN Microservices) built with **MongoDB Atlas**, **Express / Node.js**, **React (Vite + RTK Query)**, **Redis**, **RabbitMQ**, and **Razorpay**, designed for deployment on **AWS (ECR → ECS Fargate → ALB → Target Groups)**.

This `README.md` is the **single project guide** for QRAYO (replacing `project.md`). It documents both **what is currently implemented** and **step-by-step plans and specs** for every planned microservice, schema, event, security control, observability layer, and AWS deployment workflow.

---

## Table of Contents

1. [Architecture Overview](#1-architecture-overview)
2. [Tech Stack](#2-tech-stack)
3. [Repository Structure](#3-repository-structure)
4. [Services Status & Local Port Plan](#4-services-status--local-port-plan)
5. [Global API Conventions](#5-global-api-conventions)
6. [Getting Started (Auth Service)](#6-getting-started-auth-service)
7. [Auth Service — Complete Step-by-Step Guide (Implemented)](#7-auth-service--complete-step-by-step-guide-implemented)
8. [Planned Microservices — Specs & Step-by-Step Guides](#8-planned-microservices--specs--step-by-step-guides)
   - [8.1 Product Service](#81-product-service)
   - [8.2 Cart Service](#82-cart-service)
   - [8.3 Order Service](#83-order-service)
   - [8.4 Payment Service (Razorpay)](#84-payment-service-razorpay)
   - [8.5 Notification Service](#85-notification-service)
   - [8.6 AI Buddy Service](#86-ai-buddy-service)
   - [8.7 Seller Dashboard Service](#87-seller-dashboard-service)
   - [8.8 Frontend (React + Vite + RTK Query)](#88-frontend-react--vite--rtk-query)
9. [Entities & Schemas](#9-entities--schemas)
10. [Service–Entity Mapping Table](#10-serviceentity-mapping-table)
11. [Event-Driven Architecture (RabbitMQ)](#11-event-driven-architecture-rabbitmq)
12. [Security Architecture & Checklist](#12-security-architecture--checklist)
13. [Observability & Logging](#13-observability--logging)
14. [Deployment Guide (AWS)](#14-deployment-guide-aws)
15. [Development Workflow (Git & Feature-Branch TDD)](#15-development-workflow-git--feature-branch-tdd)
16. [Design Alignment Notes & Known Gaps](#16-design-alignment-notes--known-gaps)
17. [License](#17-license)

---

## 1. Architecture Overview

QRAYO separates marketplace domains into independent Express/Node.js microservices backed by MongoDB Atlas, Redis, and RabbitMQ, fronted by a React (Vite + RTK Query) web client and routed in production through an AWS Application Load Balancer (ALB).

```mermaid
flowchart LR
    Client["React Client (Vite + RTK Query)"] --> ALB["ALB (Path Rules)"]

    ALB -->|"/auth/*"| Auth["Auth Service"]
    ALB -->|"/products/*"| Product["Product Service"]
    ALB -->|"/cart/*"| Cart["Cart Service"]
    ALB -->|"/orders/*"| Order["Order Service"]
    ALB -->|"/payments/*"| Payment["Payment Service (Razorpay)"]
    ALB -->|"/ai-buddy/*"| AI["AI Buddy Service"]
    ALB -->|"/seller/dashboard/*"| Seller["Seller Dashboard Service"]

    Auth --> Redis["Redis (Blacklist / Cache / Rate Limit)"]
    Product --> Redis
    Cart --> Product
    Order --> Cart
    AI --> Product
    AI --> Cart

    Auth --> MQ["RabbitMQ (Topic Exchange)"]
    Product --> MQ
    Order --> MQ
    Payment --> MQ

    MQ --> Cart
    MQ --> Notif["Notification Service"]
    MQ --> Seller

    Auth --> DB["MongoDB Atlas"]
    Product --> DB
    Cart --> DB
    Order --> DB
    Payment --> DB
    Notif --> DB
```

### Core Platform Pillars

- **Stack:** MongoDB Atlas, Express/Node.js, React (Vite + RTK Query), RabbitMQ, Redis, Razorpay
- **Auth:** JWT (current: single 1-day JWT in httpOnly cookie + Bearer support; planned: access + refresh tokens in httpOnly cookie, Google OAuth via Passport)
- **Security:** Helmet, CORS, CSRF (double-submit cookie), XSS sanitization, rate limiting (Redis), RBAC
- **Observability:** Morgan + Pino structured logs, `x-request-id` correlation header, AWS CloudWatch
- **Deploy:** Docker images → AWS ECR → ECS Fargate → ALB (path rules) → Target Groups

---

## 2. Tech Stack

| Layer | Technology | Status |
| --- | --- | --- |
| Runtime & API | Node.js (CommonJS), Express 5 | Implemented (`backend/auth`) |
| Database | MongoDB / MongoDB Atlas (Mongoose) | Implemented (`backend/auth`) |
| Cache / Token Revocation | Redis (`ioredis`) | Implemented (`backend/auth` blacklist) |
| Validation | `express-validator` (or `zod` for planned services) | Implemented (`backend/auth`) |
| Auth & Passwords | `jsonwebtoken`, `bcryptjs`, `cookie-parser` | Implemented (`backend/auth`) |
| OAuth (Planned) | Google OAuth (Passport) | Planned |
| Messaging | RabbitMQ (event bus) | Planned |
| Payments | Razorpay (Stripe noted as optional alternative) | Planned |
| Security Middleware | Helmet, CORS, CSRF (double-submit), XSS sanitize, Redis rate limiter, RBAC | Planned |
| Observability | Morgan + Pino, `x-request-id`, AWS CloudWatch | Planned |
| Frontend | React (Vite + RTK Query) | Planned |
| Testing | Jest, Supertest, MongoDB Memory Server | Implemented (`backend/auth`) |
| Deployment | AWS ECR, ECS Fargate, ALB, Target Groups | Planned |

---

## 3. Repository Structure

```text
QRAYO/
├── backend/
│   ├── auth/                              # Auth & address management service (Implemented)
│   │   ├── .env.example                   # Environment variable template
│   │   ├── jest.config.js                 # Jest configuration
│   │   ├── jest.setup.js                  # MongoMemoryServer + mocked Redis setup
│   │   ├── package.json
│   │   ├── server.js                      # Bootstraps dotenv, DB connection, HTTP server (:3000)
│   │   └── src/
│   │       ├── app.js                     # Express app, JSON/cookie middleware, /auth mount
│   │       ├── __tests__/                 # 7 test suites (29 passing tests)
│   │       │   ├── auth.register.test.js
│   │       │   ├── auth.login.test.js
│   │       │   ├── auth.me.test.js
│   │       │   ├── auth.logout.test.js
│   │       │   ├── auth.addresses.get.test.js
│   │       │   ├── auth.addresses.create.test.js
│   │       │   └── auth.addresses.delete.test.js
│   │       ├── controllers/
│   │       │   └── auth.controller.js
│   │       ├── db/
│   │       │   ├── db.js                  # Mongoose connection (MONGODB_URI)
│   │       │   └── redis.js               # ioredis client (REDIS_HOST/PORT/PASSWORD)
│   │       ├── middlewares/
│   │       │   ├── auth.middleware.js     # Extracts & verifies JWT, checks Redis blacklist
│   │       │   └── validator.middleware.js# express-validator rules
│   │       ├── models/
│   │       │   └── user.model.js          # User + embedded addressSchema
│   │       └── routes/
│   │           └── auth.route.js          # /auth route definitions
│   ├── product/                           # Initial Express/Mongoose scaffold (local, not yet committed)
│   ├── cart/                              # Planned
│   ├── order/                             # Planned
│   ├── payment/                           # Planned
│   ├── notification/                      # Planned
│   ├── ai-buddy/                          # Planned
│   └── seller-dashboard/                  # Planned
├── frontend/                              # Planned React (Vite + RTK Query) app
├── .gitignore
└── README.md                              # Single source of truth project guide
```

---

## 4. Services Status & Local Port Plan

> **Important:** Right now both `backend/auth/server.js` and the local `backend/product/server.js` scaffold listen on port `3000`. Use a `PORT` environment variable (with distinct defaults below) once you run multiple services side by side.

| Service | Path | Suggested Local Port | Status |
| --- | --- | --- | --- |
| Auth Service | `backend/auth` | `3000` (current hardcoded default) | Core auth & address routes implemented (**7/7 suites, 29/29 tests passing**). Planned: `PATCH /auth/users/me`, refresh tokens, Google OAuth, RabbitMQ events (`user.created`, `user.updated`), pincode/phone validation. |
| Product Service | `backend/product` | `3001` | Initial Express/Mongoose scaffold only (untracked locally; no routes/models/tests yet). |
| Cart Service | `backend/cart` | `3002` | Planned |
| Order Service | `backend/order` | `3003` | Planned |
| Payment Service (Razorpay) | `backend/payment` | `3004` | Planned |
| Notification Service | `backend/notification` | `3005` (health/worker) | Planned |
| AI Buddy Service | `backend/ai-buddy` | `3006` | Planned |
| Seller Dashboard Service | `backend/seller-dashboard` | `3007` | Planned |
| Frontend (React + Vite) | `frontend/` | `5173` | Planned |

---

## 5. Global API Conventions

Apply these conventions consistently across all microservices:

1. **Implicit Versioning (`v1`):** Base paths represent `v1` implicitly (e.g., `/auth`, `/products`, `/cart`, `/orders`, `/payments`, `/seller/dashboard`). Introduce `/v2/...` only when making breaking contract changes.
2. **Correlation ID (`x-request-id`):** Accept an incoming `x-request-id` header or generate a UUID per request, attach it to the response header, include it in every log entry, and forward it on downstream HTTP calls and RabbitMQ message headers.
3. **Request Validation:** Validate all request bodies, params, and query strings with `express-validator` (already used in `backend/auth`) or `zod`. Reject invalid requests with `400 Bad Request` and structured error details.
4. **Authentication & Authorization:** Protect private endpoints with JWT verification (cookie or `Authorization: Bearer <token>`) and enforce role checks (`user` / `seller` / `admin` — see [Section 16](#16-design-alignment-notes--known-gaps)) plus resource ownership checks (`resource.userId === req.user.id`).
5. **Idempotency:** Safe/retryable endpoints such as `POST /auth/logout` and `POST /payments/razorpay/order` must be idempotent (e.g., repeated logout succeeds with `200`; repeated Razorpay order creation for the same cart reuses the active pending payment order).
6. **Health Endpoint (for ECS/ALB):** Add `GET /health` to every service returning `200 { status: "ok", service: "<name>" }` once wired for container deployment.
7. **Standard HTTP Status Codes:** `200` OK, `201` Created, `400` Validation/Bad Input, `401` Unauthenticated/Revoked Token, `403` Forbidden (RBAC/Ownership), `404` Not Found, `409` Conflict (duplicate/state clash), `429` Rate Limited, `500` Internal Error.

---

## 6. Getting Started (Auth Service)

### Prerequisites

- **Node.js** (LTS recommended) and `npm`
- **MongoDB** (local instance or MongoDB Atlas cluster — recommended: one dedicated Atlas project and M0 cluster per application for isolation)
- **Redis** (local instance or managed Redis such as Redis Cloud / Upstash)

> Running `npm test` in `backend/auth` requires **neither** MongoDB nor Redis running externally because `jest.setup.js` starts an in-memory MongoDB server and mocks `ioredis`.

### Step-by-Step Local Setup

1. **Navigate to the Auth service and install dependencies:**
   ```bash
   cd backend/auth
   npm install
   ```

2. **Create your `.env` file from `.env.example`:**
   ```bash
   cp .env.example .env
   ```
   On Windows PowerShell:
   ```powershell
   Copy-Item .env.example .env
   ```

3. **Fill in the required environment variables** (never commit `.env`):
   ```env
   MONGODB_URI=your_mongodb_connection_string
   JWT_SECRET=a_long_random_secret_string
   REDIS_HOST=your_redis_host
   REDIS_PORT=23412
   REDIS_PASSWORD=your_redis_password
   ```
   - Generate a strong `JWT_SECRET`, for example:
     ```bash
     node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
     ```
   - For MongoDB Atlas, point `MONGODB_URI` specifically to this app's database and whitelist your dev IP (or ECS egress in production).

4. **Run the automated tests first to verify setup:**
   ```bash
   npm test
   ```
   Expected result: `7 passed, 7 total` suites and `29 passed, 29 total` tests.

5. **Start the server:**
   ```bash
   npm run dev   # development with nodemon (if nodemon is installed globally/locally)
   npm start     # production / standard node execution
   ```
   The server logs `server is running on port 3000`, `Connected to MongoDB`, and `Connected to Redis...`.

> **Note on `nodemon`:** `backend/auth/package.json` defines `"dev": "nodemon server.js"` without listing `nodemon` in `devDependencies`. Use `npm start` if `nodemon` is not installed globally, or run `npm i -D nodemon`.

---

## 7. Auth Service — Complete Step-by-Step Guide (Implemented)

Base URL: `http://localhost:3000` (all routes mounted under `/auth` in `backend/auth/src/app.js`).

### Route Summary

| Method | Endpoint | Auth | Status | Description |
| --- | --- | --- | --- | --- |
| `POST` | `/auth/register` | Public | Implemented | Register as `user` (default) or `seller`, hash password, issue JWT cookie |
| `POST` | `/auth/login` | Public | Implemented | Login with `email` or `username` + `password`, issue JWT cookie |
| `POST` | `/auth/logout` | Public | Implemented | Blacklist active JWT in Redis until expiry and clear cookie (idempotent) |
| `GET` | `/auth/me` | Required | Implemented | Fetch the currently authenticated user profile |
| `PATCH` | `/auth/users/me` | Required | Planned | Update profile fields with server-side HTML sanitization; emit `user.updated` |
| `GET` | `/auth/users/me/addresses` | Required | Implemented | List all saved addresses (including `isDefault`) |
| `POST` | `/auth/users/me/addresses` | Required | Implemented | Add an address (`isDefault: true` unsets previous default) |
| `DELETE` | `/auth/users/me/addresses/:addressId` | Required | Implemented | Delete a saved address belonging to the current user |

### How Authentication & Token Revocation Work

```mermaid
sequenceDiagram
    participant C as Client
    participant A as Auth Service
    participant M as MongoDB
    participant R as Redis

    C->>A: POST /auth/register or /auth/login
    A->>M: Validate user & bcrypt password
    M-->>A: User document
    A-->>C: Set-Cookie token=<jwt> (httpOnly, secure, 1d) + 201/200 JSON

    C->>A: GET /auth/me (cookie or Bearer header)
    A->>A: jwt.verify(token, JWT_SECRET)
    A->>R: GET blacklist:<token>
    R-->>A: null (not revoked)
    A->>M: User.findById(req.user.id)
    A-->>C: 200 Current user JSON

    C->>A: POST /auth/logout
    A->>A: Verify token & compute remaining TTL
    A->>R: SET blacklist:<token> "true" EX <ttl>
    A-->>C: Clear-Cookie token + 200 OK
```

1. **Token Extraction (`extractToken` in `backend/auth/src/middlewares/auth.middleware.js`):**
   - Checks `req.cookies.token` first, then falls back to `Authorization: Bearer <token>`.
   - Returns `401 Unauthorized` if no token is present.
2. **Signature & Expiry Verification:**
   - Calls `jwt.verify(token, process.env.JWT_SECRET)`. Invalid or expired tokens return `401 Unauthorized`.
   - Signed JWT payload contains `{ id, username, email, role }` with `expiresIn: "1d"`.
3. **Redis Blacklist Check:**
   - Looks up `blacklist:<token>` in Redis. If found, returns `401 Unauthorized`.
   - If Redis errors unexpectedly, returns `500 Internal server error` (fail-closed).
4. **Cookie Security Note for Local Testing:**
   - `register` and `login` set `res.cookie("token", token, { httpOnly: true, secure: true, maxAge: 24 * 60 * 60 * 1000 })`.
   - Modern browsers generally treat `http://localhost` as secure and send the cookie automatically.
   - CLI tools like `curl` **will not** send a `Secure` cookie back over plain `http://` when using `-b cookies.txt`. For local `curl` / Postman testing over HTTP, read the JWT value from the `Set-Cookie` response header and pass `-H "Authorization: Bearer <token>"` on protected requests.

---

### Endpoint-by-Endpoint Details

#### Step 1: Register a User or Seller — `POST /auth/register`

- **Validation rules (`registerUserValidations`):**
  - `username`: required string, trimmed, minimum 3 characters
  - `email`: required string, trimmed, lowercased, valid email format
  - `password`: required string, minimum 6 characters
  - `fullName.firstName`: required non-empty trimmed string
  - `fullName.lastName`: required non-empty trimmed string
  - `role`: optional (empty/falsy ignored), trimmed string, must be `"user"` or `"seller"` (defaults to `"user"`)
- **Behavior:**
  1. Rejects validation errors with `400 { errors: [...] }`.
  2. Checks for existing user with matching `email` or `username`; returns `409` on duplicate (also handles MongoDB `E11000` race condition).
  3. Hashes password with `bcrypt.hash(password, 10)` and stores user (schema marks `password` with `select: false`).
  4. Signs 1-day JWT, sets `token` httpOnly cookie, returns `201` without `password`.
- **Example request:**
  ```bash
  curl -i -X POST http://localhost:3000/auth/register \
    -H "Content-Type: application/json" \
    -d '{
      "username": "shivam_dev",
      "email": "shivam@example.com",
      "password": "Password123!",
      "fullName": { "firstName": "Shivam", "lastName": "Garade" },
      "role": "seller"
    }'
  ```
- **Success response (`201`):**
  ```json
  {
    "message": "User registered successfully",
    "user": {
      "id": "<objectId>",
      "username": "shivam_dev",
      "email": "shivam@example.com",
      "fullName": { "firstName": "Shivam", "lastName": "Garade" },
      "role": "seller",
      "addresses": []
    }
  }
  ```
- **Planned enhancements:** Issue short-lived access token in body + httpOnly refresh cookie; emit `user.created` to RabbitMQ.

---

#### Step 2: Login — `POST /auth/login`

- **Validation rules (`loginUserValidations`):**
  - `email`: optional string, trimmed, lowercased, valid email
  - `username`: optional string, trimmed, non-empty
  - Custom rule: at least one of `email` or `username` is required
  - `password`: required non-empty string
- **Behavior:**
  1. Builds query from provided `email` and/or `username` (if both are provided, both must match the same user record).
  2. Loads user with `.select("+password")` and verifies via `bcrypt.compare`.
  3. Returns `401 { message: "Invalid email or password" }` if user is missing, has no password, or password does not match.
  4. Signs 1-day JWT, sets `token` cookie, returns `200` with user object.
- **Example request:**
  ```bash
  curl -i -X POST http://localhost:3000/auth/login \
    -H "Content-Type: application/json" \
    -d '{
      "email": "shivam@example.com",
      "password": "Password123!"
    }'
  ```
- **Planned enhancements:** Return short-lived access token in body alongside httpOnly refresh cookie; record device metadata (`userAgent`, IP, timestamp).

---

#### Step 3: Fetch Current User — `GET /auth/me`

- **Middleware:** `authMiddleware`
- **Behavior:** Looks up `User.findById(req.user.id)`. Returns `401` if token is missing, invalid, expired, blacklisted in Redis, or user no longer exists.
- **Example request:**
  ```bash
  curl http://localhost:3000/auth/me \
    -H "Authorization: Bearer <TOKEN>"
  ```
- **Success response (`200`):**
  ```json
  {
    "message": "Current user fetched successfully",
    "user": {
      "id": "<objectId>",
      "username": "shivam_dev",
      "email": "shivam@example.com",
      "fullName": { "firstName": "Shivam", "lastName": "Garade" },
      "role": "seller",
      "addresses": []
    }
  }
  ```

---

#### Step 4: Manage Saved Addresses

##### List Addresses — `GET /auth/users/me/addresses`
- **Middleware:** `authMiddleware`
- **Example request:**
  ```bash
  curl http://localhost:3000/auth/users/me/addresses \
    -H "Authorization: Bearer <TOKEN>"
  ```
- **Success response (`200`):** `{ "message": "Addresses fetched successfully", "addresses": [...] }`

##### Add Address — `POST /auth/users/me/addresses`
- **Middleware:** `authMiddleware`, `addUserAddressValidations`
- **Validation rules:**
  - `street`, `city`, `state`, `zip`, `country`: required non-empty trimmed strings
  - `isDefault`: optional boolean (defaults to `false`)
- **Behavior:** When `isDefault` is `true`, every existing address on the user is flipped to `isDefault: false` before appending the new address so at most one default exists.
- **Example request:**
  ```bash
  curl -X POST http://localhost:3000/auth/users/me/addresses \
    -H "Authorization: Bearer <TOKEN>" \
    -H "Content-Type: application/json" \
    -d '{
      "street": "123 MG Road",
      "city": "Pune",
      "state": "Maharashtra",
      "zip": "411001",
      "country": "India",
      "isDefault": true
    }'
  ```
- **Success response (`201`):** `{ "message": "Address added successfully", "address": { ... } }`
- **Planned enhancements:** Add pincode format and phone number validation.

##### Delete Address — `DELETE /auth/users/me/addresses/:addressId`
- **Middleware:** `authMiddleware`
- **Behavior:**
  1. Validates `mongoose.isValidObjectId(addressId)` — returns `400 { message: "Invalid address ID" }` if malformed.
  2. Finds subdocument via `user.addresses.id(addressId)` — returns `404 { message: "Address not found" }` if absent (also prevents deleting another user's address).
  3. Calls `address.deleteOne()`, saves user, returns `200 { message: "Address deleted successfully" }`.
- **Example request:**
  ```bash
  curl -X DELETE http://localhost:3000/auth/users/me/addresses/<ADDRESS_ID> \
    -H "Authorization: Bearer <TOKEN>"
  ```

---

#### Step 5: Logout — `POST /auth/logout`

- **Middleware:** Public (idempotent)
- **Behavior:**
  1. Extracts token from cookie or `Authorization: Bearer <token>`.
  2. If present, verifies signature. Invalid or expired tokens are ignored (so Redis is never polluted and logout still returns `200`).
  3. If valid and remaining lifetime `ttl = decoded.exp - now > 0`, runs `redis.set("blacklist:" + token, "true", "EX", ttl)`.
  4. Calls `res.clearCookie("token", { httpOnly: true, secure: true })` and returns `200 { message: "User logged out successfully" }`.
- **Example request:**
  ```bash
  curl -i -X POST http://localhost:3000/auth/logout \
    -H "Authorization: Bearer <TOKEN>"
  ```
- **Planned enhancements:** Revoke the current refresh session in DB/Redis alongside clearing both access/refresh cookies.

---

#### Step 6: Next Planned Auth Additions

Implement these on dedicated feature branches when expanding Auth:
1. **`PATCH /auth/users/me`** — Update allowed profile fields (`fullName`, etc.), sanitize HTML server-side against XSS, and emit `user.updated` for analytics.
2. **RabbitMQ Publisher (`feature/auth-rabbitmq`)** — Publish `user.created` after registration and `user.updated` after profile updates.
3. **Refresh Token Flow** — Issue short-lived access token (e.g., `15m`) in response body + rotating refresh token in httpOnly cookie, store/revoke refresh session server-side, add device metadata logging.
4. **Google OAuth (Passport)** — Add `/auth/google` and `/auth/google/callback`, link or create user without requiring password, issue session tokens.

---

### Auth Service Test Suite Coverage

Run `cd backend/auth && npm test` (verified **7 suites / 29 tests passing**):

| Test File | Tests | Scope |
| --- | --- | --- |
| `auth.register.test.js` | 5 | Register & hash password, duplicate rejection, `seller` role, invalid role `400`, missing fields `400` |
| `auth.login.test.js` | 5 | Login by email, username, invalid password, missing user, validation errors |
| `auth.me.test.js` | 5 | Cookie auth, Bearer auth, missing token, invalid/expired token, blacklisted token |
| `auth.logout.test.js` | 3 | Redis blacklist + TTL, clear cookie, idempotent without/expired token |
| `auth.addresses.get.test.js` | 3 | List addresses, empty list, unauthenticated `401` |
| `auth.addresses.create.test.js` | 4 | Add address, `isDefault: true` replaces previous default, validation `400`, unauthenticated `401` |
| `auth.addresses.delete.test.js` | 4 | Delete owned address, invalid ObjectId `400`, missing/other-user address `404`, unauthenticated `401` |

---

## 8. Planned Microservices — Specs & Step-by-Step Guides

Each service below follows the same repo pattern (`server.js`, `src/app.js`, `src/db/`, `src/models/`, `src/controllers/`, `src/middlewares/`, `src/routes/`, `src/__tests__/`) and should be built incrementally using the [Feature-Branch TDD Workflow](#15-development-workflow-git--feature-branch-tdd).

### 8.1 Product Service

**Target path:** `backend/product` (currently an untracked local Express/Mongoose scaffold — before building routes, align `server.js` to load `dotenv.config()`, switch `MONGO_URI` → `MONGODB_URI` to match `backend/auth`, configure `PORT` defaulting to `3001`, and add `dev`/`start`/`test` scripts in `package.json`).

#### Planned Endpoints

| Method | Endpoint | Auth / Role | Description |
| --- | --- | --- | --- |
| `GET` | `/products` | Public | Catalog listing with full-text search (`q`), filters (`category`, min/max price), pagination, and sort |
| `GET` | `/products/seller` | `SELLER` | List products owned by the authenticated seller |
| `GET` | `/products/:id` | Public | Product details, images, and seller info (via populate). Cacheable in Redis by `id` |
| `POST` | `/products` | `SELLER` | Create product; validate title/price; seed base variant if none provided; emit `product.created` |
| `PATCH` | `/products/:id` | `SELLER` (owner) | Update product fields; invalidate Redis cache; emit `product.updated` |
| `DELETE` | `/products/:id` | `SELLER` (owner) | Soft delete (`status=archived`) or hard delete if no orders exist; emit `product.deleted` |

#### Step-by-Step Implementation Guide

1. **Bootstrap & Config:** Add `.env.example` (`PORT=3001`, `MONGODB_URI`, `JWT_SECRET`, `REDIS_HOST/PORT/PASSWORD`, `RABBITMQ_URL`, image storage creds if using object storage), `jest.config.js`, and `jest.setup.js` matching `backend/auth`.
2. **Product Model & Indexes:** Define Product schema (`title`/`name`, `description`, `price`, `category`, `stock`, `images`, `sellerId`, `variants`, `status: 'active' | 'archived'`, timestamps). Add a MongoDB **text index** on `title`/`name` + `description` for `?q=` search and compound indexes on `(category, price)` and `sellerId`.
3. **Auth & Seller RBAC Middleware:** Verify JWT (same `JWT_SECRET` + Redis blacklist check) and require `role === "seller"` (lowercase to match `backend/auth`) for write routes and `/products/seller`. Verify `product.sellerId === req.user.id` on `PATCH`/`DELETE`.
4. **Express Route Ordering:** Register `GET /products/seller` **before** `GET /products/:id` so Express does not treat `"seller"` as an `:id` parameter.
5. **Caching:** On `GET /products/:id`, check Redis key `product:<id>` first; cache misses with a TTL (e.g., 5–15 min). Invalidate `product:<id>` on `PATCH` and `DELETE`.
6. **Soft vs Hard Delete:** Default to `status = "archived"` (soft delete) if orders reference the product; exclude archived products from public `GET /products`.
7. **Events:** Publish `product.created`, `product.updated`, and `product.deleted` to RabbitMQ after DB writes succeed.
8. **Env & Tests:** Write focused Jest + Supertest tests per route (create as seller vs reject as buyer, list/search/filter, get by ID + cache, seller list, owner-only update/delete).

---

### 8.2 Cart Service

**Target path:** `backend/cart` (suggested port `3002`).

#### Planned Endpoints

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/cart` | Required | Fetch current user's cart (items, totals). Recomputes prices from Product Service to prevent tampering |
| `POST` | `/cart/items` | Required | Add `{ productId, qty }`. Validates availability; optionally reserves soft stock |
| `PATCH` | `/cart/items/:productId` | Required | Update quantity; removes line item if `qty <= 0`. Returns recalculated totals |
| `DELETE` | `/cart/items/:productId` | Required | Remove a single product line from cart |
| `DELETE` | `/cart` | Required | Clear all items in the cart |

#### Step-by-Step Implementation Guide

1. **One Cart per User:** Create Cart model with a **unique index on `userId`** and `items: [{ productId, quantity }]`. Upsert on first add.
2. **Never Trust Client Prices:** Always fetch authoritative unit price, active status, and available stock from Product Service (`GET /products/:id`) when returning `GET /cart` or modifying items. Store or compute `totalAmount` strictly on the server.
3. **Quantity & Line Rules:**
   - Validate `productId` format and integer `qty`.
   - On `POST /cart/items`, increment existing line quantity or push a new line; fail with `400`/`409` if requested total quantity exceeds stock.
   - On `PATCH /cart/items/:productId`, remove the item when `qty <= 0`.
4. **Optional Soft-Stock Reservation:** If reserving stock, track reservation TTL in Redis so abandoned carts automatically release inventory.
5. **Event Subscription (Optional):** Subscribe to `product.updated` (and `product.deleted`) on RabbitMQ to invalidate cached product snapshots or flag archived items during checkout.
6. **Tests:** Cover add item (new & increment), reject unavailable/invalid product, update quantity & auto-remove at `qty <= 0`, price recalculation from mocked Product Service, clear cart, and auth guard.

---

### 8.3 Order Service

**Target path:** `backend/order` (suggested port `3003`).

#### Planned Endpoints

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/orders` | Required | Create order from current cart: copy priced items, compute taxes/shipping, set `status=pending`, reserve inventory, emit `order.created` |
| `GET` | `/orders/me` | Required | Paginated list of the authenticated customer's orders |
| `GET` | `/orders/:id` | Required | Fetch order by id with status timeline and payment summary (buyer/seller/admin ownership check) |
| `POST` | `/orders/:id/cancel` | Required | Buyer-initiated cancel while `pending`/eligible `paid` rules apply; emit `order.cancelled` |
| `PATCH` | `/orders/:id/address` | Required | Update delivery address prior to payment capture |

#### Step-by-Step Implementation Guide

1. **Order State Machine:** Enforce valid transitions only:
   - `pending` → `confirmed` (on `payment.success`) or `cancelled` (buyer cancel / `payment.failed` / timeout)
   - `confirmed` → `shipped` → `delivered`
   - Disallow `PATCH /orders/:id/address` once payment is captured (`status !== "pending"`).
2. **Express Route Ordering:** Register `GET /orders/me` **before** `GET /orders/:id`.
3. **Price & Address Snapshotting:** At `POST /orders`, fetch the user's cart (validated against Product Service) and copy item prices, quantities, computed taxes, shipping cost, and `shippingAddress` directly into the Order document so later price or address edits never mutate historical orders.
4. **Inventory Reservation & Rollback:** Reserve stock during order creation (atomic conditional update `$gte: qty` on Product stock or dedicated internal reserve call). Release stock automatically if cancellation occurs or `payment.failed` arrives.
5. **Event Integration:**
   - Publish `order.created` (with items, totals, userId, shippingAddress) and `order.cancelled` (with reason and items for stock rollback).
   - Consume `payment.success` → mark order `confirmed`, record payment summary, trigger cart clear.
   - Consume `payment.failed` → keep retryable or cancel & release reserved stock according to policy.
6. **Tests:** Cover creating order from cart (empty cart `400`, snapshots match server prices), listing `/orders/me` paginated, buyer ownership check (`403`/`404`), cancel rules, and address update blocked after confirmation.

---

### 8.4 Payment Service (Razorpay)

**Target path:** `backend/payment` (suggested port `3004`).

> Razorpay is the primary gateway specified in section 1.5; the entity schema and mapping table also allow future Stripe/COD/UPI support via the `method` enum.

#### Planned Endpoints

| Method | Endpoint | Auth / Role | Description |
| --- | --- | --- | --- |
| `POST` | `/payments/razorpay/order` | Required | Create Razorpay Order from server-side totals (`amount`, `currency`, `receipt`). Returns `{ orderId, keyId }`. Idempotent per cart/order |
| `POST` | `/payments/verify` | Required | Verify payment signature using `paymentId`, `orderId`, and `signature`; emit `payment.success` or `payment.failed` |
| `GET` | `/payments/:id` | Buyer or Admin | Fetch payment record (status, gateway payload) |

#### Step-by-Step Implementation Guide

1. **Environment Variables:** Store `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` strictly in `.env` / Secrets Manager. Only `keyId` (public key) is ever returned to the client — never expose `keySecret`.
2. **Create Order (`POST /payments/razorpay/order`):**
   - Look up the authoritative order/cart total server-side (never accept `amount` from the client).
   - Convert currency units properly (e.g., INR rupees → paise: `Math.round(amount * 100)`).
   - Enforce **idempotency per cart/order**: if a `pending` Payment record already exists for the same cart/order and total, return its existing `{ orderId, keyId }` instead of creating duplicate Razorpay orders.
   - Persist Payment document with `status: "pending"`.
3. **Verify Signature (`POST /payments/verify`):**
   - Compute expected HMAC-SHA256 digest:
     ```js
     const expected = crypto
       .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
       .update(`${orderId}|${paymentId}`)
       .digest("hex");
     ```
   - Compare with `crypto.timingSafeEqual` (after checking equal buffer lengths) to prevent timing attacks.
   - On match: update Payment `status: "completed"`, save `transactionId: paymentId`, emit `payment.success`.
   - On mismatch: update Payment `status: "failed"`, emit `payment.failed`, return `400`.
4. **Optional Webhook Hardening:** Add a Razorpay webhook endpoint (verifying `x-razorpay-signature` against raw body) as a safety net if the browser closes before calling `/payments/verify`.
5. **RBAC on `GET /payments/:id`:** Allow only the payment owner (`payment.userId === req.user.id`) or an admin role.
6. **Tests:** Mock Razorpay SDK; test idempotent order creation, server-side amount conversion, valid HMAC signature → `completed` + `payment.success`, tampered signature → `failed` + `400`, and unauthorized access rejection.

---

### 8.5 Notification Service

**Target path:** `backend/notification` (suggested port `3005` for `/health` and metrics).

#### Responsibilities

- Listen to RabbitMQ events across the marketplace.
- Send emails (plus SMS/push per entity design).
- Persist every notification attempt and track delivery status (`pending` → `sent` / `failed`).

#### Step-by-Step Implementation Guide

1. **Dedicated Durable Queues + Dead-Letter Queue (DLQ):** Bind `notification.events` queue to the shared topic exchange for `user.created`, `order.created`, `order.cancelled`, `payment.success`, and `payment.failed`. Route repeatedly failing messages to `notification.dlq` for inspection/replay.
2. **Event-to-Template Mapping:**
   - `user.created` → Welcome email
   - `order.created` → Order placed confirmation (items, total, address)
   - `payment.success` → Payment receipt & confirmed order notice
   - `payment.failed` → Payment failure alert with retry link
   - `order.cancelled` → Cancellation & refund status email
3. **Delivery Tracking:** Insert a `Notification` document (`status: "pending"`) before calling the provider (e.g., Nodemailer/SES for email, SMS/push provider later). Update to `"sent"` on success or `"failed"` with error reason on failure.
4. **Idempotency & Ack/Nack:** Deduplicate by `(eventId, channel, userId)` so redelivered RabbitMQ messages never spam users. Call `channel.ack(msg)` only after DB update succeeds; retry transient failures with backoff before sending to DLQ.
5. **Tests:** Test event handler dispatch, DB record state transitions (`pending` → `sent` / `failed`), duplicate event suppression, and provider failure handling (mocked mailer).

---

### 8.6 AI Buddy Service

**Target path:** `backend/ai-buddy` (suggested port `3006`).

#### Responsibilities

- Acts as a personal shopping assistant.
- Parses natural language queries (e.g., *"Find me red sneakers under ₹2000"*) → translates them into structured Product Service queries.
- Can create a Cart / add items on behalf of the user.

#### Step-by-Step Implementation Guide

1. **Structured Query Parsing:** Use an LLM with tool/function calling (or strict JSON schema output) to extract filters such as `{ q: "red sneakers", category: "footwear", maxPrice: 2000, minPrice, sort }`. Validate extracted output with `zod` before hitting downstream APIs.
2. **Product Lookup Tool:** Call Product Service `GET /products` with the validated query parameters and return concise, ranked product matches (id, name, price, image, stock status).
3. **Cart Action Tool (Safe Auth Forwarding):** When the user explicitly asks to add/create a cart, forward the user's JWT (`Authorization: Bearer <token>` or cookie) to Cart Service `POST /cart/items` — never grant AI Buddy blanket admin credentials. Ask for confirmation before modifying cart quantities or clearing items if intent is ambiguous.
4. **Guardrails & Edge Cases:**
   - Apply Redis rate limiting per user to control LLM token costs.
   - Sanitize user prompts and render responses safely in React (prevent prompt injection/XSS).
   - Handle zero-match searches gracefully by suggesting relaxed filters (e.g., higher price ceiling or broader keyword).
5. **Tests:** Mock LLM and HTTP clients; verify parsing `"red sneakers under ₹2000"` yields `maxPrice: 2000`, verify invalid tool outputs are rejected, and verify auth header forwarding on cart actions.

---

### 8.7 Seller Dashboard Service

**Target path:** `backend/seller-dashboard` (suggested port `3007`).

#### Planned Endpoints

| Method | Endpoint | Auth / Role | Description |
| --- | --- | --- | --- |
| `GET` | `/seller/dashboard/metrics` | `SELLER` | Aggregated sales, revenue, and top products |
| `GET` | `/seller/dashboard/orders` | `SELLER` | Orders containing this seller's products |
| `GET` | `/seller/dashboard/products` | `SELLER` | Seller's product inventory and low-stock alerts |

#### Step-by-Step Implementation Guide

1. **Read-Model Projections (CQRS):** Maintain seller-optimized read collections updated asynchronously via RabbitMQ subscriptions (`order.created`, `payment.success`, `product.updated`) so dashboard analytics never overload transactional OLTP collections.
2. **Strict Seller Scoping:** Protect every endpoint with `authMiddleware` + `requireRole("seller")` and filter **every** query by `sellerId: req.user.id` so sellers can never inspect another seller's metrics, orders, or stock.
3. **Metrics Endpoint:** Aggregate total orders, confirmed/paid revenue (counting `payment.success` only), average order value, time-series breakdown (date range query params), and top-N products by units sold / revenue.
4. **Low-Stock Alerts:** Configurable threshold (e.g., `stock <= 5` or `?lowStockThreshold=10`) returned alongside inventory rows in `/seller/dashboard/products`.
5. **Indexes & Caching:** Index read collections on `(sellerId, createdAt)` and `(sellerId, stock)`. Cache `/metrics` briefly in Redis (e.g., 30–60s) keyed by `seller:metrics:<sellerId>:<range>`.
6. **Tests:** Verify buyer gets `403`, seller A cannot see seller B's data, metrics exclude unpaid/failed orders, and low-stock alert filtering works.

---

### 8.8 Frontend (React + Vite + RTK Query)

**Target path:** `frontend/` (suggested local port `5173`).

#### Step-by-Step Implementation Guide

1. **Scaffold App:** Initialize React + Vite in `frontend/`, install `@reduxjs/toolkit`, `react-redux`, and `react-router-dom`.
2. **Configure RTK Query Base API:** Set base URL from `VITE_API_BASE_URL` (pointing to ALB in prod or Vite dev proxy locally per service path), enable `credentials: "include"` for httpOnly cookies, and attach CSRF double-submit header when enabled.
3. **Split API Slices by Domain:** Create injected slices mirroring backend services (`authApi`, `productsApi`, `cartApi`, `ordersApi`, `paymentsApi`, `aiBuddyApi`, `sellerDashboardApi`) with proper cache tag invalidation (`Cart`, `Order`, `Product`, `User`).
4. **Routes & Role Guards:** Build public catalog/detail pages, auth pages (login/register/Google OAuth callback), protected customer pages (profile, addresses, cart, checkout, orders, AI Buddy drawer), and seller-only routes (`/seller/dashboard`, product CRUD).
5. **Razorpay Checkout Flow:** Call `POST /payments/razorpay/order` → open Razorpay Checkout modal using returned `{ orderId, keyId }` → on success callback, POST `{ paymentId, orderId, signature }` to `POST /payments/verify` → invalidate `Cart`/`Order` tags and navigate to order confirmation.
6. **Error, Empty & Loading States:** Surface server validation messages clearly, handle `401` by redirecting to login (or triggering refresh token rotation once implemented), and keep responsive, accessible design tokens.

---

## 9. Entities & Schemas

Core entities (**6**): **User**, **Product**, **Cart**, **Order**, **Payment**, **Notification**.
Optional entity (**1**): **Review**.

> **MongoDB Convention:** When implementing in Mongoose, MongoDB assigns `_id` (`ObjectId`) automatically (serialized as `id` in `backend/auth` responses), and references use `Schema.Types.ObjectId` (or UUID strings if cross-service decoupling is preferred).

### 9.1 User Entity

#### Current Implemented Schema (`backend/auth/src/models/user.model.js`)

```json
{
  "_id": "ObjectId (returned as id)",
  "username": "string (required, unique)",
  "email": "string (required, unique)",
  "password": "string (bcrypt hash, select: false)",
  "fullName": {
    "firstName": "string (required)",
    "lastName": "string (required)"
  },
  "role": "enum: ['user', 'seller'] (default: 'user')",
  "addresses": [
    {
      "_id": "ObjectId",
      "street": "string",
      "city": "string",
      "state": "string",
      "zip": "string",
      "country": "string",
      "isDefault": "boolean (default: false)"
    }
  ]
}
```

#### Original Draft Schema (from `project.md`, for reference)

```json
{
  "userId": "string (UUID)",
  "name": "string",
  "email": "string (unique)",
  "passwordHash": "string",
  "role": "enum: ['customer', 'admin']",
  "address": [
    {
      "addressId": "string (UUID)",
      "street": "string",
      "city": "string",
      "state": "string",
      "country": "string",
      "zipCode": "string",
      "isDefault": "boolean"
    }
  ],
  "createdAt": "date",
  "updatedAt": "date"
}
```

*(See [Section 16](#16-design-alignment-notes--known-gaps) for role/field alignment notes.)*

### 9.2 Product Entity

Represents products available in the store.

```json
{
  "productId": "string (UUID)",
  "name": "string",
  "description": "string",
  "price": "number",
  "category": "string",
  "stock": "number",
  "images": ["string (URL)"],
  "createdAt": "date",
  "updatedAt": "date"
}
```

*(Implementation additions from endpoint spec: `sellerId`, `variants`, `status: 'active' | 'archived'`, text index on name/title + description.)*

### 9.3 Cart Entity

Represents a user's shopping cart (one cart per user).

```json
{
  "cartId": "string (UUID)",
  "userId": "string (FK -> User.userId)",
  "items": [
    {
      "productId": "string (FK -> Product.productId)",
      "quantity": "number"
    }
  ],
  "totalAmount": "number",
  "updatedAt": "date"
}
```

### 9.4 Order Entity

Represents placed orders.

```json
{
  "orderId": "string (UUID)",
  "userId": "string (FK -> User.userId)",
  "items": [
    {
      "productId": "string (FK -> Product.productId)",
      "quantity": "number",
      "price": "number"
    }
  ],
  "totalAmount": "number",
  "status": "enum: ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled']",
  "shippingAddress": {
    "street": "string",
    "city": "string",
    "state": "string",
    "country": "string",
    "zipCode": "string"
  },
  "createdAt": "date",
  "updatedAt": "date"
}
```

### 9.5 Payment Entity

Tracks payment transactions.

```json
{
  "paymentId": "string (UUID)",
  "orderId": "string (FK -> Order.orderId)",
  "userId": "string (FK -> User.userId)",
  "amount": "number",
  "method": "enum: ['credit_card', 'debit_card', 'upi', 'paypal', 'cod']",
  "status": "enum: ['pending', 'completed', 'failed', 'refunded']",
  "transactionId": "string",
  "createdAt": "date"
}
```

### 9.6 Notification Entity

Stores user notifications (email, SMS, push/in-app).

```json
{
  "notificationId": "string (UUID)",
  "userId": "string (FK -> User.userId)",
  "type": "enum: ['email', 'sms', 'push']",
  "message": "string",
  "status": "enum: ['pending', 'sent', 'failed']",
  "createdAt": "date"
}
```

### 9.7 Review Entity (Optional)

Optional product review entity.

```json
{
  "reviewId": "string (UUID)",
  "productId": "string (FK -> Product.productId)",
  "userId": "string (FK -> User.userId)",
  "rating": "number (1-5)",
  "comment": "string",
  "createdAt": "date"
}
```

---

## 10. Service–Entity Mapping Table

| Service | Entities Owned | Responsibilities | Dependencies | RabbitMQ Events |
| --- | --- | --- | --- | --- |
| Auth/User Service | User | Register/login, issue tokens, manage profiles & addresses, emit `USER_CREATED`/`UPDATED` | Needed by all services (for auth) | Emits `user.created`, `user.updated` |
| Product Service | Product (and optional Review) | CRUD products, manage stock, serve product data to Cart/Order, emit `PRODUCT_CREATED`/`UPDATED`/`DELETED` | Cart, Order, Review Service | Emits `product.created`, `product.updated`, `product.deleted` |
| Cart Service | Cart | Add/remove items, validate stock/price, compute totals, maintain one cart per user | Product Service (for price/stock) | Subscribes to `product.updated` (optional) |
| Order Service | Order | Create/manage orders, track lifecycle, reserve inventory, emit `ORDER_CREATED`/`UPDATED` | Cart, Payment, Notification | Emits `order.created`, `order.cancelled` (consumes `payment.success`, `payment.failed`) |
| Payment Service | Payment | Handle Razorpay/Stripe integration, verify payments, emit `PAYMENT_SUCCESS`/`FAILED` | Order, Notification | Emits `payment.success`, `payment.failed` |
| Notification Service | Notification | Listen to events, send emails/SMS/push, track delivery status | User, Order, Payment | Subscribes to all major events (`user.created`, `order.created`, `order.cancelled`, `payment.success`, `payment.failed`) |
| AI Buddy Service | — | Parse natural language shopping queries, query Product Service, create/update Cart for user | Auth, Product, Cart | — |
| Seller Dashboard Service | — (read-model projections) | Aggregated seller metrics & insights (`/seller/dashboard/metrics`, `/seller/dashboard/orders`, `/seller/dashboard/products`) | Auth (event-fed read model) | Subscribes to `order.created`, `payment.success`, `product.updated` |

---

## 11. Event-Driven Architecture (RabbitMQ)

### Recommended Topology

1. **Exchange:** Single durable topic exchange, e.g., `qrayo.events` (`type: "topic", durable: true`).
2. **Routing Keys:** Dot-delimited lowercase `<entity>.<action>` matching the event catalog below.
3. **Queues:** One durable queue **per consuming service** (e.g., `notification.events`, `seller-dashboard.events`, `order.payment-events`, `cart.product-events`) so each service receives its own copy of subscribed events independently.
4. **Dead-Letter Exchange (DLX) / DLQ:** Configure `qrayo.dlx` + `<queue>.dlq` so poison messages never block consumers.
5. **Standard Message Envelope:**
   ```json
   {
     "eventId": "uuid-v4",
     "type": "order.created",
     "occurredAt": "2027-01-01T12:00:00.000Z",
     "requestId": "x-request-id-value",
     "data": {}
   }
   ```

### Event Catalog

| Routing Key | Producer | Suggested Subscribers | Purpose |
| --- | --- | --- | --- |
| `user.created` | Auth Service | Notification Service, Analytics | Send welcome email, initialize metrics |
| `user.updated` | Auth Service | Analytics / downstream projections | Sync profile changes |
| `product.created` | Product Service | Search/Indexers (optional) | Catalog indexing |
| `product.updated` | Product Service | Cart Service (optional), Seller Dashboard | Refresh prices/stock, low-stock alerts |
| `product.deleted` | Product Service | Cart Service (optional), Seller Dashboard | Mark unavailable / remove from inventory views |
| `order.created` | Order Service | Notification Service, Seller Dashboard | Confirmation email, seller order projection |
| `order.cancelled` | Order Service | Notification Service, Product Service (stock release), Seller Dashboard | Notify buyer, restore inventory |
| `payment.success` | Payment Service | Order Service, Notification Service, Seller Dashboard, Cart Service | Confirm order, receipt email, revenue metrics, clear cart |
| `payment.failed` | Payment Service | Order Service, Notification Service | Release/retry reservation, alert buyer |

### How to Wire Producer & Consumer Safely

1. Wrap `amqplib` in a small shared-pattern helper `src/broker/broker.js` with `connect()`, `publish(routingKey, payload)`, and `subscribe(queue, routingKeys, handler)`.
2. Mark published messages `{ persistent: true }` and keep queues `{ durable: true }`.
3. In unit tests, mock `src/broker/broker.js` (same pattern as Redis in `backend/auth/jest.setup.js`) so tests stay fast and isolated.
4. Always wrap handlers with idempotency checks using `eventId` and ack only after persistence succeeds.

---

## 12. Security Architecture & Checklist

Implement these controls across every service as it reaches production readiness:

- **HTTP Security Headers (`helmet`):** Add `app.use(helmet())` in every Express service to harden headers (`X-Content-Type-Options`, `Strict-Transport-Security`, etc.).
- **CORS:** Restrict `origin` to explicit allowed frontend origins (`process.env.CORS_ORIGIN`) with `credentials: true` (never use `*` with cookies).
- **CSRF Protection (Double-Submit Cookie):** For cookie-authenticated state-changing requests (`POST`/`PATCH`/`DELETE`), issue a readable CSRF token cookie (`SameSite=Lax/Strict`) and require matching `x-csrf-token` header on mutation routes.
- **XSS Sanitization:** Sanitize user-generated HTML/text fields server-side (especially on `PATCH /auth/users/me`, product descriptions, and reviews) and avoid unsafe HTML injection on the client.
- **Rate Limiting (Redis-backed):** Apply sliding-window or token-bucket limits via Redis on sensitive routes (`/auth/login`, `/auth/register`, `/payments/*`, `/ai-buddy/*`) to block brute-force and abuse across ECS replicas.
- **RBAC & Ownership:** Check both role (`user` / `seller` / `admin`) and ownership (`doc.userId === req.user.id` or `doc.sellerId === req.user.id`) inside controllers/middleware — never rely on frontend route guards alone.
- **Password & Token Hygiene:** Hash passwords with `bcrypt` (cost 10+, already active in `backend/auth`), keep `password` excluded via `select: false`, store JWTs in `httpOnly` + `secure` cookies, and revoke logged-out tokens in Redis with remaining TTL.
- **Secrets Management:** Keep secrets strictly in `.env` locally (never committed) and in AWS Secrets Manager / SSM Parameter Store in ECS. Keep `.env.example` updated whenever adding an env var.
- **Input Validation:** Reject unexpected types and enforce string length/range bounds with `express-validator` or `zod` before hitting Mongoose.

---

## 13. Observability & Logging

1. **Structured Logging (`morgan` + `pino`):**
   - Use `pino` for JSON structured application logs (`level`, `time`, `service`, `requestId`, `userId`, `msg`, error stack).
   - Use `morgan` (piped into Pino) for HTTP access logs (`method`, `url`, `status`, `responseTime`, `requestId`).
2. **Correlation (`x-request-id`):**
   - Add middleware that reads `req.headers["x-request-id"]` or generates `crypto.randomUUID()`, assigns `req.id`, sets `res.setHeader("x-request-id", req.id)`, and forwards it on inter-service HTTP requests and RabbitMQ envelopes.
3. **AWS CloudWatch:**
   - Send container `stdout`/`stderr` from ECS Fargate using the `awslogs` log driver to dedicated log groups per service (e.g., `/ecs/qrayo/auth`, `/ecs/qrayo/product`, ...).
   - Set retention policies (e.g., 14–30 days for dev, longer for prod) and CloudWatch Alarms for elevated `5xx` rates, high memory/CPU, task restarts, and RabbitMQ DLQ depth.

---

## 14. Deployment Guide (AWS)

Target pipeline: **`ECR → ECS Fargate → ALB (path rules) → Target Groups`**

### Step-by-Step Deployment Checklist

1. **Containerize Each Service:**
   - Add a lean multi-stage or `node:20-alpine` `Dockerfile` (and `.dockerignore` excluding `node_modules`, `.env`, tests) inside each `backend/<service>/`.
   - Ensure each service binds `process.env.PORT` and exposes `GET /health`.
2. **Push Images to Amazon ECR:**
   - Create one ECR repository per service (e.g., `qrayo-auth`, `qrayo-product`, ...).
   - Authenticate Docker to ECR, build, tag with commit SHA + version tag (e.g., `v0.1.0-auth`), and push.
3. **Configure Secrets & Infrastructure:**
   - Store `MONGODB_URI`, `JWT_SECRET`, Redis credentials, `RABBITMQ_URL`, and `RAZORPAY_KEY_SECRET` in AWS Secrets Manager or SSM Parameter Store.
   - Provision managed MongoDB Atlas, Redis, and RabbitMQ (or Amazon MQ) with restricted VPC/security-group access.
4. **Create ECS Fargate Cluster & Task Definitions:**
   - One ECS Service + Task Definition per microservice (CPU/memory right-sized per load).
   - Attach `awslogs` CloudWatch logging and inject env vars/secrets from Secrets Manager.
   - Add container health checks calling `GET /health`.
5. **Configure Application Load Balancer (ALB) & Target Groups:**
   - Create one Target Group (target type `ip`, matching container port) per microservice with `/health` health checks.
   - Attach HTTPS (ACM certificate) listener on port `443` and redirect HTTP `80` → `443`.
   - Add **ALB path-based routing rules** (highest specificity first):
     - `/auth/*` → `qrayo-auth-tg`
     - `/products/*` → `qrayo-product-tg`
     - `/cart/*` → `qrayo-cart-tg`
     - `/orders/*` → `qrayo-order-tg`
     - `/payments/*` → `qrayo-payment-tg`
     - `/ai-buddy/*` → `qrayo-ai-buddy-tg`
     - `/seller/dashboard/*` → `qrayo-seller-dashboard-tg`
   - Keep `notification` service private (no public ALB rule required unless exposing an internal admin/health route).
6. **Deploy Frontend:** Build `frontend/` (`npm run build`) with `VITE_API_BASE_URL` pointing to the ALB domain and host static assets (e.g., S3 + CloudFront or Vercel).
7. **Smoke-Test Production:** Verify `GET /health` across target groups, confirm `x-request-id` appears in CloudWatch logs, test register/login/logout cookie behavior over HTTPS, and verify RabbitMQ event delivery.

---

## 15. Development Workflow (Git & Feature-Branch TDD)

1. **One Cohesive Feature Branch per Resource/Feature:** Branch off clean `main` (e.g., `feature/auth-register`, `feature/auth-session`, `feature/auth-addresses`, `feature/product-crud`, `chore/consolidate-readme`).
2. **Test First (Red):** Write focused Jest + Supertest tests covering the **major cases** (happy path, key `400` validation checks, duplicate/conflict, auth/ownership guards — typically 2–4 focused tests per route). Avoid redundant micro-edge-case clutter.
3. **Implement Next (Green):** Write the minimal, clean code needed to pass tests.
4. **Never Commit Before Tests Pass:** Verify all tests pass locally before committing.
5. **Conventional Commits:** Prefix commit messages consistently (`feat(<service>): ...`, `fix(<service>): ...`, `test(<service>): ...`, `docs: ...`, `chore: ...`).
6. **Merge Strategy & PRs:** Merge routine feature branches into `main` with `git merge --no-ff` and delete the merged local branch. Use GitHub PRs for major milestones (e.g., RabbitMQ integration or completing an entire service).
7. **Milestone Tags:** Tag completed services (e.g., `v0.1.0-auth`, `v0.2.0-product`).
8. **Secret Hygiene:** Never commit `.env`, API keys, or `node_modules/`. Always update `.env.example` when introducing new variables.

---

## 16. Design Alignment Notes & Known Gaps

The original `project.md` spec had a few differences compared to the implemented `backend/auth` code and local scaffolds. Keep these aligned as new services are built:

| Area | Original `project.md` Draft | Current Code / Recommended Alignment |
| --- | --- | --- |
| User roles | Endpoint section used `USER` / `SELLER`; User entity draft used `['customer', 'admin']` | `backend/auth` uses `['user', 'seller']` (default `'user'`). Add `'admin'` explicitly later if needed for Payment/admin endpoints (`GET /payments/:id`). |
| User schema fields | `userId`, `name`, `passwordHash`, `address[].addressId`, `address[].zipCode` | `backend/auth` uses `_id` (returned as `id`), `username`, `fullName: { firstName, lastName }`, `password` (`select: false`), `addresses[].zip`, `addresses[].isDefault`. |
| Auth token model | Short-lived access token (body) + refresh token (httpOnly cookie) + Google OAuth | `backend/auth` currently issues a single 1-day JWT in httpOnly `token` cookie (`secure: true`) and accepts `Authorization: Bearer <token>`, revoked via Redis blacklist on logout. Refresh rotation & Google OAuth remain planned. |
| Auth address validation | Mentions `pincode` / `phone` validation | `backend/auth` currently validates `street`, `city`, `state`, `zip`, `country` (non-empty strings) and optional boolean `isDefault`. |
| `backend/product` env & port | Separate service | Local untracked scaffold currently uses `process.env.MONGO_URI` (without `dotenv.config()`) and port `3000`. Align to `MONGODB_URI`, load `dotenv`, and assign port `3001` before implementing routes. |
| Payment gateways | Section 1.5 specifies Razorpay; mapping table mentions Razorpay/Stripe; entity lists `paypal`/`cod` | Build Razorpay first as the primary gateway; keep `method` enum extensible if adding Stripe/COD later. |
| Numbering | Jumped from `1.5 Payment` to `1.7 Notification` | Cleaned up sequentially as `8.1`–`8.8` in this README. |
| `nodemon` dev script | `npm run dev` | `backend/auth/package.json` calls `nodemon server.js` without listing `nodemon` in `devDependencies`. Use `npm start` or install `nodemon` as a dev dependency. |

---

## 17. License

ISC
