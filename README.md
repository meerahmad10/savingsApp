# Farewell Fund — 365-Day Group Savings Challenge

A full-stack Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, and MongoDB Atlas web application that helps university friends save **Rs. 66,795** each for their farewell trip through an independent 365-day savings chart.

## Features

- **Authentication**: Register, Login, Logout, bcrypt password hashing, JWT HTTP-only cookie sessions (`jose`), Forgot Password & Reset Password (with optional SMTP via Nodemailer and dev preview fallback), protected routes via middleware, and profile management.
- **Group Management**: Create groups, auto-generated unique 8-character invite codes & shareable invite links, join via code/link, view members & joining dates, rotate invite codes (admin), remove members (admin), leave group, and transfer ownership.
- **Independent 365-Day Savings Chart**: Dynamic 1–365 PKR grid per member (`365 × 366 / 2 = Rs. 66,795`). Save in any order, search & filter (All / Pending / Completed / Reversed), range quick-jumps, Surprise Pick, confirmation modal, atomic MongoDB transactions, unique partial index against duplicates, deposit reversal with audit trail.
- **Group Dashboard & Leaderboard**: Real-time MongoDB aggregation stats (total saved, target, completion %, member counts), Recharts member comparison bar chart, clickable member progress views (read-only for others), and 3 leaderboard rankings (Highest Savings, Most Completed, Completion %).
- **History & Audit Trail**: Paginated deposit history with status filters, one-click undo for own completed deposits, and full `AuditLog` timeline.
- **UI/UX**: Dark forest green & warm cream design palette, responsive mobile/desktop navigation, dark/light mode, toast notifications, loading skeletons, and empty states.

## Tech Stack

- **Framework**: Next.js 15 (App Router) + TypeScript
- **Styling**: Tailwind CSS + Radix/shadcn-style UI + Lucide React
- **Charts**: Recharts
- **Database**: MongoDB Atlas + Mongoose ODM (cached serverless connection)
- **Validation**: Zod
- **Auth**: `bcryptjs` + `jose` HTTP-only secure cookies
- **Deployment**: Vercel

## Database Models (`src/lib/models/`)

1. `User` — account profile and bcrypt `passwordHash` (`select: false`)
2. `Group` — group metadata, `ownerId`, and unique `inviteCode`
3. `GroupMembership` — unique `{ groupId, userId }`, `role` (`admin`/`member`), `joinedAt`
4. `SavingsChallenge` — independent 365-day progress per `{ groupId, userId }` (no 365 wasted docs!)
5. `DepositTransaction` — deposits & reversals with unique partial index `{ challengeId, number }` where `status: "completed"`
6. `Invitation` — active/rotatable group invite codes with expiry and usage counters
7. `AuditLog` — immutable event log for deposits, reversals, and group management
8. `PasswordResetToken` — SHA-256 hashed tokens with MongoDB TTL expiration

## Local Development

```bash
cd farewell-fund
npm install
cp .env.example .env.local
# Fill in MONGODB_URI and AUTH_SECRET in .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `MONGODB_URI` | Yes | MongoDB Atlas SRV connection string (recommended DB: `farewell_fund`) |
| `AUTH_SECRET` | Yes | Random 64-char hex secret (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) |
| `NEXT_PUBLIC_APP_URL` | Yes | Base URL (e.g., `http://localhost:3000` or your Vercel domain) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Optional | Enables real password reset emails via Nodemailer |

## MongoDB Atlas Network Access

For Vercel serverless deployment:
1. Open MongoDB Atlas → **Network Access** → **Add IP Address**.
2. Add `0.0.0.0/0` (Allow Access from Anywhere) so Vercel's dynamic serverless IPs can connect, while keeping a strong database username/password in `MONGODB_URI`.
3. Verify your database user has `readWrite` access to `farewell_fund`.

## Verification Commands

```bash
npm run typecheck    # TypeScript validation
npm run verify:db    # End-to-end live MongoDB Atlas test (cleans up automatically)
npm run build        # Production build verification
```

## Deploying to Vercel

1. Push the `farewell-fund` directory to a GitHub repository.
2. Import the repository in **Vercel**.
3. If the repo root contains other projects, set **Root Directory** to `farewell-fund`.
4. Add `MONGODB_URI`, `AUTH_SECRET`, and `NEXT_PUBLIC_APP_URL` under **Settings → Environment Variables**.
5. Deploy!
