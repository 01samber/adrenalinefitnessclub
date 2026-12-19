# Adrenaline Fitness Club — full project handover

Give this file to a new chat before continuing work. It describes what the app is, which branch to use, which outside services are connected, where each feature lives, and how to test it.

Checked on 19 December 2026. The local site, Neon database, owner login, athlete login, schedule APIs, Gemini key, and Resend key all responded successfully at that check.

## What this is

Adrenaline Fitness Center is a Next.js web app for coach Anwar Greige and his athletes.

- Anwar manages athletes, cash payments, memberships, the weekly gym timetable, progress, and analytics.
- An athlete signs in, sees their own payments, sessions, progress, and alerts.
- The app runs in a browser on a computer or a phone. It is not published on the public internet yet.
- While developing, it runs at `http://localhost:3000`.
- A desktop shortcut named `Adrenaline Fitness` opens that address. The shortcut only works while the app is running.

## How to start again later

1. Open the folder `D:\adrenalinefitnessclub`.
2. Confirm `.env` exists. It is gitignored. Never commit it and never paste its secret values into chat.
3. Install packages if `node_modules` is missing: `npm install`.
4. Start the site: `npm run dev`.
5. Open `http://localhost:3000` or the desktop shortcut.
6. If the page loads without the gold gym styling, stop the server, delete the `.next` folder, and run `npm run dev` again.

PowerShell on this computer does not support `&&`. Chain commands with `;` and stop on failure:

```powershell
npm run dev
```

## Branches

Repository: `https://github.com/01samber/adrenalinefitnessclub.git`

| Branch | What it is | Tip when this file was written |
| --- | --- | --- |
| `backend` | Current working branch. Contains the latest app code. | `0305f8f` Show the next appointment countdown on phones. |
| `frontend` | Same commit as `backend`. Kept in sync after each finished change. | `0305f8f` |
| `main` | Older. Local `main` is ahead of `origin/main` and is behind `backend`. Do not treat `main` as the current product. | local `9876581`, `origin/main` is `9d5f522` |

`backend` and `frontend` currently contain the same code. The app is one Next.js project: pages and API routes live together. There is no separate frontend server.

When a change is finished and the user asks to update the branches:

1. Commit on `backend`.
2. Fast-forward local `frontend` to `backend`.
3. Push `origin backend` and `origin frontend`.
4. Do not merge or push `main` unless the user explicitly asks.

Commit author used for this project: `01samber` / `samberberbara01@gmail.com`. Set those only for the commit command, then remove the environment variables. Do not change git config.

Recent work already on both `backend` and `frontend`:

- `0305f8f` Phone timetable and next-appointment countdown.
- `5158b72` Live weekly timetable on both Sessions pages.
- `e1dac57` Deleting an athlete removes them and their records from the database.
- `458f2f9` Gold dropdown used for every menu.
- `a2bcfbb` Three-day unpaid window and weekly schedule.
- `725611a` Formal verification letter.
- `9ab6333` Anwar can resend the verification email.
- `8009782` Verification email and temporary first password.
- `cea76a3` OKOK screenshots read with the current Gemini models.

## Stack

| Piece | What is used |
| --- | --- |
| App | Next.js 16.2.9, App Router, React 19, TypeScript |
| Styling | Tailwind CSS 4 plus custom Iron Lanes CSS in `src/app/globals.css` (`afc-*` classes, gold `#f0b429`, black `#08090c`) |
| Fonts | Geist, Geist Mono, Oswald |
| Auth | NextAuth credentials provider, JWT sessions |
| Database | PostgreSQL on Neon, database name `neondb` |
| ORM | Prisma 6.19.3 |
| Validation | Zod |
| Passwords | bcrypt |
| Email | Resend |
| Scale screenshots | Google Gemini |
| Watches | Terra code exists, but Terra is not configured and is not in use |

There is no public OKOK API. Anwar imports a screenshot. Gemini reads the numbers.

## Outside services

### Neon

- Holds all club data.
- Connection string is `DATABASE_URL` in `.env`.
- Prisma reads `.env` only.
- Apply migrations with `npx prisma migrate deploy`.
- On 19 December 2026, all 10 migrations were applied and the schema was up to date.
- Neon can briefly refuse a connection even when the network is up. Retry before changing the host.

### NextAuth

- `NEXTAUTH_SECRET` signs the session.
- `NEXTAUTH_URL` is `http://localhost:3000`. Phone links in emails will keep pointing at localhost until this becomes the public site address.

### Resend

- `RESEND_API_KEY` sends the athlete verification email.
- `EMAIL_FROM` is `Adrenaline Fitness <onboarding@resend.dev>`.
- Until a domain is verified in Resend, Resend only delivers to the Resend account's own email address.
- If the key is missing, the app returns that the email was not sent. It must not crash the profile page.
- Code: `src/server/services/email.service.ts`.

### Gemini

- `GEMINI_API_KEY` lets Anwar import an OKOK International screenshot on Progress.
- Models, in order: `gemini-3.5-flash-lite`, then `gemini-3.8-flash`.
- Request uses header `x-goog-api-key` and camelCase `inlineData` / `mimeType`.
- Code: `src/server/services/okok-scan.service.ts`.
- Route: `POST /api/owner/progress/scan`.

### Terra

- Code remains in `src/server/services/terra.service.ts` and `POST /api/wearables/terra`.
- `TERRA_DEV_ID`, `TERRA_API_KEY`, and `TERRA_WEBHOOK_SECRET` are empty.
- Do not turn Terra or n8n back on unless the user asks.

## Environment variables

Names only. Values stay in `.env`.

| Name | Role |
| --- | --- |
| `DATABASE_URL` | Neon Postgres |
| `NEXTAUTH_SECRET` | Session signing |
| `NEXTAUTH_URL` | Public base URL used in emails |
| `GEMINI_API_KEY` | OKOK screenshot reading |
| `RESEND_API_KEY` | Verification email |
| `EMAIL_FROM` | Sender shown on the email |
| `TERRA_DEV_ID` | Unused while empty |
| `TERRA_API_KEY` | Unused while empty |
| `TERRA_WEBHOOK_SECRET` | Unused while empty |
| `SEED_OWNER_EMAIL` / `SEED_OWNER_PASSWORD` | Seed only |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | Seed only |
| `SEED_CLIENT_EMAIL` / `SEED_CLIENT_PASSWORD` | Seed only |

`.env.example` shows the shape of the file. `.gitignore` ignores `.env*` except `.env.example`.

## Test accounts

These seed logins are shown on the local login page in development.

| Role | Email | First password |
| --- | --- | --- |
| Owner | `anwargreige@afc.com` | `1234` |
| Admin / owner | `admin@afc.com` | `1234` |
| Athlete | `client@afc.com` | `1234` |

A newly created athlete always starts with password `1234`, must verify email, then must choose a new password of at least 8 characters that is not `1234`. Existing seed users were already marked verified and are not forced through that first-password screen.

## Product rules that must stay

- Payments are cash only. `PaymentMethod` is only `CASH`.
- Marking a payment `PAID` extends the same membership by one calendar month from the current end date. If the end date is empty, the paid month starts on the payment day. Logic: `nextMembershipEndDate` in `src/server/services/membership.service.ts`.
- The reminder starts 3 days before the end date and includes the end date. Access is blocked the day after the end date.
- Block sentence, exact: `Kindly pay for the membership in order to get access to the platform and the gym.`
- Reminder sentence: `Your membership ends on {date}. Please pay your membership in cash before that date to keep access to the platform and the gym.`
- An active membership with no end date is not blocked.
- Do not invent end dates from old payments.
- "Today" is the Asia/Beirut calendar day from `gymToday()` in `src/server/utils/dates.ts`. Date-only values are stored at UTC midnight.
- A new athlete with the Paid box unticked can use the platform for 3 calendar days: the join day and the next two days. The end date is join date plus 2 days. After that, the same payment block applies. This is a membership block, not the Frozen status.
- If Paid is ticked when the athlete is created, a cash `PAID` payment is recorded and the normal one-month membership starts.
- A new subscription is either one membership plan or PT only.
- During the last 3 days, Anwar can renew the same session count or a different one. The new plan applies when the payment is marked `PAID`.
- Plan prices are edited on Analytics. A private discount belongs only to that athlete and is set on Progress.
- Deleting an athlete is a hard delete. It removes the user and their schedule, payments, progress, and alerts. The Squad page has no Deleted bin.
- Weekly schedule: Monday is 1, Sunday is 7. Times are hourly from 06:00 to 21:00. Duration is 60 minutes.
- Anwar sees athlete names on the timetable. An athlete sees counts only, plus `You` on their own time.
- Both can reschedule. Only Anwar can delete a scheduled time.
- The countdown uses the next weekly session, or an approved one-off booking if that comes first.

## Pages

### Public

| Path | Purpose |
| --- | --- |
| `/` | Sends a signed-in owner to the owner dashboard and an athlete to the athlete dashboard. Otherwise sends them to login. |
| `/login` | Sign in |
| `/verify-email` | Athlete opens the email link |
| `/unauthorized` | Wrong role |

### Anwar

| Path | Menu name | Purpose |
| --- | --- | --- |
| `/owner/dashboard` | Control Center | Club overview |
| `/owner/clients` | Squad | Athlete list. Phone layout uses cards. |
| `/owner/clients/new` | | Add an athlete, Paid box, weekly times |
| `/owner/clients/[clientId]` | | Athlete profile, freeze, delete, subscription |
| `/owner/payments` | Payments | Cash ledger |
| `/owner/pt-sessions` | PT integrated session | PT price |
| `/owner/subscriptions` | Memberships | Plans and memberships |
| `/owner/bookings` | Sessions | Live timetable, countdown, one-off session book |
| `/owner/measurements` | Progress | OKOK import, readings, private discount |
| `/owner/reports` | Analytics | Club numbers and plan prices |

### Athlete

| Path | Menu name | Purpose |
| --- | --- | --- |
| `/client/dashboard` | Performance Hub | Athlete home |
| `/client/payments` | Payments | Own payments |
| `/client/bookings` | Sessions | Live timetable, countdown, own times |
| `/client/progress` | Progress | Own OKOK readings, view only |
| `/client/notifications` | Alerts | Payment and club alerts |
| `/client/set-password` | | Forced after the first login with `1234` |

## APIs

All app APIs live under `src/app/api`. Owner routes call `requireOwner`. Athlete routes call `requireClient`.

### Auth

| Method | Path | Purpose |
| --- | --- | --- |
| GET/POST | `/api/auth/[...nextauth]` | Sign in and session |
| POST | `/api/auth/verify-email` | Confirm the email token |
| POST | `/api/client/password` | Replace the first password |

### Owner

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/owner/dashboard` | Dashboard numbers |
| GET, POST | `/api/owner/clients` | List or create athletes |
| GET, PATCH, DELETE | `/api/owner/clients/[clientId]` | Read, update, or hard-delete an athlete |
| POST | `/api/owner/clients/[clientId]/freeze` | Freeze |
| POST | `/api/owner/clients/[clientId]/reactivate` | Reactivate |
| POST | `/api/owner/clients/[clientId]/verification-email` | Resend verification |
| GET | `/api/owner/clients/[clientId]/measurements` | Athlete measurements |
| PATCH | `/api/owner/clients/[clientId]/discount` | Private discount |
| GET, POST | `/api/owner/payments` | Payments |
| PATCH | `/api/owner/payments/[paymentId]/status` | Mark cash paid or unpaid |
| GET, POST | `/api/owner/subscriptions` | Memberships |
| PATCH | `/api/owner/subscriptions/[subscriptionId]` | Update membership |
| POST | `/api/owner/subscriptions/[subscriptionId]/renew` | Choose renewal plan |
| POST | `/api/owner/subscriptions/[subscriptionId]/cancel` | Cancel membership |
| GET, POST | `/api/owner/plans` | Plans |
| PATCH | `/api/owner/plans/[planId]` | Plan price |
| GET, PUT | `/api/owner/pt-session` | PT price |
| GET | `/api/owner/bookings` | One-off sessions |
| POST | `/api/owner/bookings/[bookingId]/approve` | Approve |
| POST | `/api/owner/bookings/[bookingId]/reject` | Reject |
| POST | `/api/owner/bookings/[bookingId]/cancel` | Cancel |
| GET | `/api/owner/schedule` | Weekly list with names |
| GET | `/api/owner/schedule/occupancy` | Who is booked at one day and time |
| GET | `/api/owner/schedule/board` | Full live week, names, next appointment |
| GET | `/api/owner/schedule/next` | Next appointment and time left |
| PATCH, DELETE | `/api/owner/schedule/[sessionId]` | Move or delete a weekly time |
| GET, POST | `/api/owner/measurements` | Progress readings |
| POST | `/api/owner/progress/scan` | Read an OKOK screenshot with Gemini |
| GET, POST | `/api/owner/progress` | Progress notes and readings |
| GET | `/api/owner/analytics` | Analytics |

### Athlete

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/client/me` | Own profile, membership, alerts |
| GET | `/api/client/payments` | Own payments |
| GET | `/api/client/bookings` | Own one-off sessions |
| GET | `/api/client/schedule` | Own weekly times and counts |
| GET | `/api/client/schedule/occupancy` | Count only, no names |
| GET | `/api/client/schedule/board` | Full live week, counts only, no names |
| GET | `/api/client/schedule/next` | Own next appointment and time left |
| PATCH | `/api/client/schedule/[sessionId]` | Move own weekly time |
| GET | `/api/client/measurements` | Own readings |
| GET | `/api/client/progress` | Own progress |
| GET | `/api/client/notifications` | Alerts |
| PATCH | `/api/client/notifications/[notificationId]/read` | Mark alert read |
| GET | `/api/client/wearables` | Watch connection status |

### Watch webhook

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/wearables/terra` | Terra webhook. Returns 503 while the Terra secret is empty. |

## Schedule behaviour

- Data lives in the `weekly_sessions` table. No extra schedule table was added.
- Days and times are defined in `src/lib/weekly-schedule.ts`.
- Beirut clock helpers are in `src/lib/gym-clock.ts`.
- Board and countdown logic is in `src/server/services/schedule.service.ts`.
- The Sessions UI is `src/components/schedule/WeeklyScheduleBoard.tsx`.
- The always-visible countdown is `src/components/schedule/NextAppointmentBar.tsx`, shown by `AppShell` on owner and athlete pages.
- The board refreshes about every 15 seconds while the tab is visible. The countdown ticks every second.
- Below 768px width, the week grid is replaced by day buttons and a list of hours.
- On a wider screen, the full Monday-to-Sunday grid is shown.
- Athlete board responses must not include an `athletes` list.

## Database

Schema: `prisma/schema.prisma`.

Migrations, oldest first:

1. `20260619110010_init_gym_schema`
2. `20261210120000_cash_only_payment_method`
3. `20261210140000_prices_discounts_and_watches`
4. `20261216120000_apple_watch_procedure`
5. `20261216130000_okok_progress_and_pt_session`
6. `20261216140000_okok_scan_and_membership_renewal`
7. `20261216150000_okok_details_view`
8. `20261218130000_client_email_verification`
9. `20261218150000_signup_payment_and_weekly_schedule`
10. `20261218160000_delete_client_removes_records`

Main tables: `User`, `Business`, `ClientProfile`, `Plan`, `Subscription`, `PtSessionPrice`, `Payment`, `PaymentReminder`, `BodyMeasurement`, `ProgressNote`, `FitnessReferenceRange`, `ClientDiscount`, `AthleteProcedure`, `AthleteProcedureStep`, `WearableConnection`, `WearableMetric`, `ScheduleSlot`, `Booking`, `WeeklySession`, `ExerciseCategory`, `WorkoutSession`, `WorkoutExercise`, `AuditLog`, `Notification`.

Athlete-owned rows cascade when the athlete user is deleted. Owner-owned rows and audit actors stay restricted, so deleting an owner would not wipe the audit trail.

On 19 December 2026 the database had 5 active athletes, 1 frozen athlete, 2 owners, 5 plans, and 4 weekly sessions.

Useful commands:

```powershell
npx prisma migrate status
npx prisma migrate deploy
npx prisma generate
npm run db:seed
```

`prisma generate` fails with a file lock if `npm run dev` is holding the Prisma engine. Stop the dev server first, generate, then start the server again.

## Where to change things

| If you need to change | Open |
| --- | --- |
| Page layout, phone spacing, timetable look | `src/app/globals.css`, `src/components/layout/AppShell.tsx` |
| Owner menu | `src/lib/owner-sidebar.ts` |
| Athlete menu | `src/lib/client-sidebar.ts` |
| Login errors and block sentences | `src/lib/login-errors.ts` |
| Membership month, reminder, unpaid 3-day window | `src/server/services/membership.service.ts` |
| Creating an athlete, Paid box, weekly times, hard delete | `src/server/services/owner-client.service.ts` |
| Add-athlete form | `src/app/owner/clients/new/page.tsx`, `src/lib/create-client-form.ts` |
| Weekly timetable and countdown | `src/server/services/schedule.service.ts`, `src/components/schedule/` |
| Cash payments | `src/server/services/payment.service.ts` |
| Verification email | `src/server/services/email.service.ts`, `src/server/services/client-access.service.ts` |
| OKOK screenshot reading | `src/server/services/okok-scan.service.ts` |
| OKOK labels on screen | `src/components/progress/OkokDetails.tsx`, `src/types/okok.ts` |
| Gold dropdown | `src/components/ui/Select.tsx` |
| Database shape | `prisma/schema.prisma`, then a new folder under `prisma/migrations` |
| Secrets and service keys | `.env` only |

## Check that it works

With `npm run dev` running:

1. Open `http://localhost:3000/login`. The page should return and show the gym styling.
2. Sign in as `anwargreige@afc.com`. Control Center, Squad, Payments, Sessions, Progress, and Analytics should open.
3. On Sessions, the countdown should show the next appointment, and the timetable should list the week.
4. Sign out. Sign in as `client@afc.com`. The athlete should see the same week with counts, not other athletes' names.
5. `npx prisma migrate status` should say the database schema is up to date.

Result of the 19 December 2026 check:

- Login page returned HTTP 200 and the gym CSS loaded.
- Owner sign-in worked. Dashboard returned 200. The owner board returned 112 time slots and the next appointment.
- Athlete sign-in worked. `/api/client/me` returned 200. The athlete board returned 112 slots and did not include athlete names.
- Neon answered, and all 10 migrations were applied.
- The Gemini key could read the configured model.
- The Resend key was accepted by Resend.
- Terra keys were empty, which is expected.

## Not done yet

- The site is not deployed. Athletes cannot open it from their own phones away from this computer.
- `NEXTAUTH_URL` is still localhost, so verification links only work on this computer.
- Resend is still on the test sender `onboarding@resend.dev`, so mail to a new athlete's own address needs a verified domain first.
- There is no installable home-screen app and no offline mode.
- Terra watch sync is present in code and switched off.
- `main` is not the branch with the current product.

## Rules for the next chat

- Work on `backend`, then fast-forward `frontend`, and push those two branches when the user asks to update them.
- Do not push `main` unless asked.
- Do not commit `.env` or print Neon, NextAuth, Gemini, or Resend secrets.
- Do not invent payments, freeze unrelated athletes, or undo the cash-only rules.
- Do not claim the site reads the OKOK scale from the cloud. Anwar imports a screenshot.
- After UI changes, check the page in the browser on a phone-sized screen and on a desktop screen.
- Keep this file updated when a later change alters branches, services, or product rules.
