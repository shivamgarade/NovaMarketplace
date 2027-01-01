# QRAYO

Full-stack microservices online marketplace built with the **MERN** stack (MongoDB, Express, React, Node.js), **Redis**, **RabbitMQ**, and **Razorpay**.

See [project.md](project.md) for the full architecture and planned endpoint specifications.

## Repository Structure

```text
QRAYO/
├── backend/
│   └── auth/         # Authentication & address management microservice
├── .gitignore
├── project.md        # Architecture, schemas, and API plan
└── README.md
```

Additional services (`product`, `cart`, `order`, `payment`, `notification`, `ai-buddy`, `seller-dashboard`) and `frontend/` will be added under this structure.

## Tech Stack

- **Runtime & API:** Node.js, Express 5
- **Database & Cache:** MongoDB (Mongoose), Redis (ioredis)
- **Messaging & Payments (Planned):** RabbitMQ, Razorpay
- **Frontend (Planned):** React (Vite + RTK Query)
- **Testing:** Jest, Supertest, MongoDB Memory Server

## Services Status

| Service | Path | Status |
| --- | --- | --- |
| Auth Service | `backend/auth` | Core auth & address routes implemented (27/27 tests passing); `PATCH /auth/users/me` and RabbitMQ events planned |
| Product Service | — | Planned |
| Cart Service | — | Planned |
| Order Service | — | Planned |
| Payment Service (Razorpay) | — | Planned |
| Notification Service | — | Planned |
| AI Buddy Service | — | Planned |
| Seller Dashboard | — | Planned |
| Frontend (React + Vite) | — | Planned |

## Auth Service Endpoints (`backend/auth`)

Runs on `http://localhost:3000` by default. Protected routes accept the `token` httpOnly cookie or `Authorization: Bearer <token>`.

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | Public | Register a new user, hash password, issue JWT cookie |
| `POST` | `/auth/login` | Public | Login with email or username and password |
| `POST` | `/auth/logout` | Public | Clear token cookie and blacklist active JWT in Redis |
| `GET` | `/auth/me` | Required | Fetch the currently authenticated user |
| `GET` | `/auth/users/me/addresses` | Required | List saved addresses (including `isDefault`) |
| `POST` | `/auth/users/me/addresses` | Required | Add a new address (`isDefault: true` unsets previous default) |
| `DELETE` | `/auth/users/me/addresses/:addressId` | Required | Delete a saved address belonging to the authenticated user |

## Getting Started (Auth Service)

1. Install dependencies:
   ```bash
   cd backend/auth
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your values:
   - `MONGODB_URI`
   - `JWT_SECRET`
   - `REDIS_HOST`
   - `REDIS_PORT`
   - `REDIS_PASSWORD`
3. Run the server:
   ```bash
   npm run dev   # development (nodemon)
   npm start     # production
   ```
4. Run tests (uses in-memory MongoDB and mocked Redis — no external services required):
   ```bash
   npm test
   ```

## License

ISC
