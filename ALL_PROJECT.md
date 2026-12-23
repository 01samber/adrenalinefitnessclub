# Adrenaline Fitness Club — full project handover

A new chat does **not** remember the previous conversation. Before any work, read this file, stay on the `backend` branch, and follow the rules at the bottom.

This file is the source of truth for branches, outside services, APIs, product rules, and how to test the app. It does not contain secret values. Those stay in `.env`.

Last updated: 23 December 2026. `backend` and `frontend` share the same tip after the 23 December UI and database check. The local site is running at `http://localhost:3000`.

## First message to paste into the new chat

```text
Read ALL_PROJECT.md first. Stay on the backend branch. Do not commit .env or print secrets. Continue from that file.
```

## What this is

Adrenaline Fitness Center is a Next.js web app for coach Anwar Greige and his athletes.

- Anwar manages athletes, cash payments, memberships, the weekly gym timetable, progress, and analytics.
- An athlete signs in, sees their own payments, sessions, progress, and alerts.
- The app runs in a browser on a computer or a phone. It is not published on the public internet yet.
- While developing, it runs at `http://localhost:3000`.
- A desktop shortcut named `Adrenaline Fitness` opens that address. The shortcut only works while the app is running.
- The computer can also show a LAN address such as `http://192.168.10.187:3000`. That address is not a public website.

## How to start again later

1. Open the folder `D:\adrenalinefitnessclub`.
2. Confirm the current branch is `backend`: `git branch --show-current`.
3. Confirm `.env` exists. It is gitignored. Never commit it and never paste its secret values into chat.
4. Install packages if `node_modules` is missing: `npm install`.
5. Start the site: `npm run dev`.
6. Open `http://localhost:3000` or the desktop shortcut.
7. If the page loads without the gold gym styling, stop the server, delete the `.next` folder, and run `npm run dev` again.

PowerShell on this computer does not support `&&`. Chain commands with `;` and stop on failure:

```powershell
npm run dev
```

## Branches

Repository: `https://github.com/01samber/adrenalinefitnessclub.git`

| Branch | What it is | Tip when this file was written |
| --- | --- | --- |
| `backend` | Current working branch. Contains the latest app code and this handover. | Same tip as `frontend` after the 23 December UI and database check. |
| `frontend` | Same commit as `backend`. Kept in sync after each finished change. | Same tip as `backend`. |
| `main` | Older. Local `main` is ahead of `origin/main` and is behind `backend`. Do not treat `main` as the current product. | local `9876581`, `origin/main` is `9d5f522` |

`backend` and `frontend` currently contain the same code. The app is one Next.js project: pages and API routes live together. There is no separate frontend server and no separate database branch. Neon is the one shared database for the local app.

When a change is finished and the user asks to update the branches:

1. Commit on `backend`.
2. Fast-forward local `frontend` to `backend`.
3. Push `origin backend` and `origin frontend`.
4. Do not merge or push `main` unless the user explicitly asks.

Commit author used for this project: `01samber` / `samberberbara01@gmail.com`. Set those only for the commit command, then remove the environment variables. Do not change git config.

Recent work already on both `backend` and `frontend`:

- `10c9f49` Club page cleanup, weekly session counts, and the OKOK scan validation fix.
- `5f6aa81` Concurrent lag fixes, Neon pooler settings, and the 23 December pentest.
- `430893e` Project handover after the 22 December security and scale check.
- `91a8952` Security, session, and 200-athlete scale fixes, plus owner-only schedule changes.
- `d260e77` Project handover file.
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
| Automation | n8n is not used. Do not add it unless the user asks. |

There is no public OKOK API. Anwar imports a screenshot. Gemini reads the numbers.

This Next.js version has breaking changes. Before writing app code, read the relevant guide in `node_modules/next/dist/docs/`.

## Outside services and APIs

The app uses its own Next.js API routes under `src/app/api`. Those routes talk to Neon through Prisma. Three outside services are actually in use: Neon, Resend, and Gemini. NextAuth is the login library, not an outside account. Terra is coded and switched off.

### Neon

- Holds all club data.
- Provider: Neon PostgreSQL.
- Database: `neondb`.
- User: `neondb_owner`.
- Host used by the app: the Neon pooler host in `DATABASE_URL`. Do not print the password.
- Connection string is `DATABASE_URL` in `.env`. Prisma reads `.env` only.
- Prisma adds `connection_limit=30`. When the host contains `-pooler.`, Prisma also adds `pgbouncer=true`.
- That Neon pooler is the database load balancer. There is no HTTP reverse proxy while the site is only running on this computer.
- Apply migrations with `npx prisma migrate deploy`.
- On 19 December 2026, all 10 migrations were applied and the schema was up to date.
- Neon can briefly refuse a connection even when the network is up. Retry before changing the host.

### NextAuth

- Library: `next-auth` 4.24.14, credentials provider, JWT session.
- Route: `/api/auth/[...nextauth]`.
- Code: `src/lib/auth.ts`.
- `NEXTAUTH_SECRET` signs the session.
- `NEXTAUTH_URL` is `http://localhost:3000`. Phone links in emails will keep pointing at localhost until this becomes the public site address.
- Frozen users cannot sign in. The message is `Your account is frozen. Please contact the coach or gym owner.`
- Unverified invited athletes cannot sign in. The message is `Verify your email before signing in. Open the message sent to your email.`
- The JWT reloads role, status, `mustChangePassword`, and `sessionVersion` from the database at most every 8 seconds. Concurrent requests share one user lookup. A browser cannot clear `mustChangePassword` by calling session update.
- Changing the first password increments `sessionVersion`, so older JWTs stop working.
- Sign-in is limited to 8 attempts per email in 15 minutes. A missing account still runs a bcrypt compare.
- `src/proxy.ts` sends unsigned visitors from `/owner` and `/client` pages to login, and sends the wrong role to `/unauthorized`. APIs still check the signed-in user themselves.

### Resend

- Purpose: send the athlete verification email.
- Dashboard: `https://resend.com`.
- API used by the app: `POST https://api.resend.com/emails`.
- Auth header: `Authorization: Bearer` plus `RESEND_API_KEY`.
- `EMAIL_FROM` is `Adrenaline Fitness <onboarding@resend.dev>`.
- Until a domain is verified in Resend, Resend only delivers to the Resend account's own email address.
- If the key is missing, the app returns that the email was not sent. It must not crash the profile page.
- The verification token is 32 random bytes. Only the SHA-256 hash is stored. The link lasts 72 hours.
- Anwar can send the email again from the athlete profile. That calls `POST /api/owner/clients/[clientId]/verification-email`.
- The athlete confirms the link at `/verify-email`, which calls `POST /api/auth/verify-email`.
- Code: `src/server/services/email.service.ts` and `src/server/services/client-access.service.ts`.

### Gemini

- Purpose: read an OKOK International screenshot into the scale labels.
- Key: `GEMINI_API_KEY` from Google AI Studio.
- Endpoint: `POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent`.
- Models, in order: `gemini-3.5-flash-lite`, then `gemini-3.8-flash`.
- Request uses header `x-goog-api-key` and camelCase `inlineData` / `mimeType`.
- Accepted images: JPEG, PNG, WEBP.
- Only Anwar imports a screenshot, on `/owner/measurements`. Athletes only view their readings on `/client/progress`.
- Status words stored with a reading: Healthy, High, Perfect. High is gold. Healthy and Perfect are green.
- Code: `src/server/services/okok-scan.service.ts`.
- Route: `POST /api/owner/progress/scan`.
- Do not invent a Gemini key. Do not claim the site pulls the scale from the cloud.

### Terra

- Purpose if it were on: Apple Watch and Samsung Watch totals.
- Code remains in `src/server/services/terra.service.ts`, `GET /api/client/wearables`, and `POST /api/wearables/terra`.
- `TERRA_DEV_ID`, `TERRA_API_KEY`, and `TERRA_WEBHOOK_SECRET` are empty.
- The webhook returns 503 while the secret is empty.
- Do not turn Terra or n8n back on unless the user asks.

## Environment variables

Names only. Values stay in `.env`.

| Name | Role | In use now |
| --- | --- | --- |
| `DATABASE_URL` | Neon Postgres | Yes |
| `NEXTAUTH_SECRET` | Session signing | Yes |
| `NEXTAUTH_URL` | Base URL used in emails | Yes, still localhost |
| `GEMINI_API_KEY` | OKOK screenshot reading | Yes |
| `RESEND_API_KEY` | Verification email | Yes |
| `EMAIL_FROM` | Sender shown on the email | Yes, test sender |
| `TERRA_DEV_ID` | Terra | No, empty |
| `TERRA_API_KEY` | Terra | No, empty |
| `TERRA_WEBHOOK_SECRET` | Terra | No, empty |
| `SEED_OWNER_EMAIL` / `SEED_OWNER_PASSWORD` | Seed only | Optional |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | Seed only | Optional |
| `SEED_CLIENT_EMAIL` / `SEED_CLIENT_PASSWORD` | Seed only | Optional |

`.env.example` shows the shape of the file. `.gitignore` ignores `.env*` except `.env.example`.

On 19 December 2026 the live `.env` had Neon, NextAuth, Gemini, and Resend set. Terra keys were empty. The Gemini key could read the configured model, and the Resend key was accepted by Resend. Do not print those values to confirm them again.

## Test accounts

These seed logins are shown on the local login page in development.

| Role | Email | First password |
| --- | --- | --- |
| Owner | `anwargreige@afc.com` | `1234` |
| Admin, stored as owner | `admin@afc.com` | `1234` |
| Athlete | `client@afc.com` | `1234` |

A newly created athlete always starts with password `1234`, must verify email, then must choose a new password of at least 8 characters that is not `1234`. The server ignores any other temporary password. Existing seed users were already marked verified and are not forced through that first-password screen. After the first login, the athlete is sent to `/client/set-password`.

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
- On Sessions, only Anwar can add an athlete to a day and time. The athlete then sees that time on their own Sessions page.
- Anwar clicks a time on the Sessions grid. An empty time opens Add. A booked time opens Add, Reschedule, and Cancel for the athletes already there.
- An athlete cannot have more weekly times than the active membership allows. If the plan is 2 sessions a week, adding a third time is refused.
- Only Anwar can reschedule. Rescheduling moves the existing time. It does not add another day. A 2-day membership still has 2 days after a move. An athlete can see the timetable and cannot move a time.
- Only Anwar can delete a scheduled time.
- One athlete cannot hold the same day and hour twice.
- The countdown uses the next weekly session, or an approved one-off booking if that comes first. The countdown lives in the page shell. Sessions does not repeat it.
- Control Center upcoming sessions count remaining weekly times this gym week, plus approved one-off bookings still ahead. Completed sessions this month count weekly times that have already ended this gym month, plus completed one-off bookings.
- Analytics sessions this month count weekly occurrences in the gym month, plus one-off bookings in that month.
- The athlete dashboard and athlete profile show weekly times. One-off bookings stay separate.
- Club pages do not show API path chips.
- Do not invent payments or freeze unrelated athletes.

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

## App APIs

All app APIs live under `src/app/api`. Owner routes call `requireOwner`. Athlete routes call `requireClient`. These are the club's own APIs. They are separate from Neon, Resend, and Gemini.

### Auth

| Method | Path | Purpose |
| --- | --- | --- |
| GET/POST | `/api/auth/[...nextauth]` | Sign in and session |
| POST | `/api/auth/verify-email` | Confirm the email token |
| GET | `/api/health` | Database health through the Neon pooler |
| POST | `/api/client/password` | Replace the first password |

### Owner

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/owner/dashboard` | Dashboard numbers |
| GET, POST | `/api/owner/clients` | List or create athletes |
| GET, PATCH, DELETE | `/api/owner/clients/[clientId]` | Read, update, or hard-delete an athlete |
| POST | `/api/owner/clients/[clientId]/freeze` | Freeze |
| POST | `/api/owner/clients/[clientId]/reactivate` | Reactivate |
| POST | `/api/owner/clients/[clientId]/verification-email` | Resend verification through Resend |
| POST | `/api/owner/clients/[clientId]/measurements` | Save an athlete measurement |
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
| GET, POST | `/api/owner/schedule` | Weekly list with names, or add an athlete to a day and time |
| GET | `/api/owner/schedule/clients` | Athletes Anwar can still add, with booked and remaining weekly times |
| GET | `/api/owner/schedule/occupancy` | Who is booked at one day and time |
| GET | `/api/owner/schedule/slot` | One grid time: booked athletes, session ids, and athletes who can still be added |
| POST | `/api/owner/schedule/slot` | Add, reschedule, or cancel from a grid click. Body `action` is `add`, `reschedule`, or `cancel` |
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
- One athlete cannot be booked twice at the same day and hour. That unique rule is in the database.
- Anwar clicks a time on the Sessions board. The slot panel loads `GET /api/owner/schedule/slot`. Add, reschedule, and cancel go through `POST /api/owner/schedule/slot`. The add form is owner-only.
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
11. `20261221140000_weekly_session_unique_slot`
12. `20261222100000_session_scale_and_indexes`

Main tables: `User`, `Business`, `ClientProfile`, `Plan`, `Subscription`, `PtSessionPrice`, `Payment`, `PaymentReminder`, `BodyMeasurement`, `ProgressNote`, `FitnessReferenceRange`, `ClientDiscount`, `AthleteProcedure`, `AthleteProcedureStep`, `WearableConnection`, `WearableMetric`, `ScheduleSlot`, `Booking`, `WeeklySession`, `ExerciseCategory`, `WorkoutSession`, `WorkoutExercise`, `AuditLog`, `Notification`.

Athlete-owned rows cascade when the athlete user is deleted. Owner-owned rows and audit actors stay restricted, so deleting an owner would not wipe the audit trail.

On 19 December 2026 the database had 5 active athletes, 1 frozen athlete, 2 owners, 5 plans, and 4 weekly sessions. Those counts can change if someone uses the app.

On 21 December 2026 the existing active athletes with memberships were placed on the weekly timetable as mock schedule data: Test Client 2 of 3 times, With Plan Client 4, marleine 6, and samer berbara 4. Remaining weekly times on 22 December 2026: Test Client 1 left, With Plan Client 0, marleine 0, samer berbara 0, No Plan Client 0. Shared times on that day: Monday 09:00 has 2, Tuesday 18:00 has 3 (With Plan Client, marleine, and samer berbara), Wednesday 10:00 has 2, Wednesday 18:00 has 2, and Thursday 10:00 has 2. Test Client still has one weekly time free so Add can be tested. No Plan Client has no membership times. George Test stays frozen and is not on the live board. No payments were invented for that mock schedule.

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
| Weekly timetable, add athlete, countdown | `src/server/services/schedule.service.ts`, `src/components/schedule/` |
| Cash payments | `src/server/services/payment.service.ts` |
| Verification email | `src/server/services/email.service.ts`, `src/server/services/client-access.service.ts` |
| OKOK screenshot reading | `src/server/services/okok-scan.service.ts` |
| OKOK labels on screen | `src/components/progress/OkokDetails.tsx`, `src/types/okok.ts` |
| Gold dropdown | `src/components/ui/Select.tsx` |
| Database shape | `prisma/schema.prisma`, then a new folder under `prisma/migrations` |
| Secrets and service keys | `.env` only |
| This handover | `ALL_PROJECT.md` |

## Check that it works

On 21 December 2026 the local site was started again with `npm run dev`. If it is stopped later, start it before testing.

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

Result of the 21 December 2026 check:

- Login page returned HTTP 200 and the gym CSS loaded.
- Owner sign-in worked. Control Center, Squad, Payments, Sessions, Progress, and Analytics opened. The owner board returned 112 time slots. The next appointment was Tuesday 18:00 for samer berbara, and the owner timetable showed that athlete's name.
- Athlete sign-in worked. `/api/client/me` returned 200. The athlete board returned 112 slots, showed counts, and did not include other athletes' names.
- Neon answered, and all 10 migrations were applied. The database still had 5 active athletes, 1 frozen athlete, 2 owners, 5 plans, and 4 weekly sessions.
- Phone layout used day buttons. Desktop layout used the Monday-to-Sunday grid.
- Terra keys were still empty, which is expected.

Later on 21 December 2026, after the Sessions add-athlete work:

- Neon had 11 migrations applied, including the unique weekly slot rule.
- The live board had mock weekly times for Test Client, With Plan Client, marleine, and samer berbara.
- Anwar added Test Client to Friday 12:00 from Sessions. Test Client then saw `You` on that time, with counts only and no other athlete names.
- Adding a fifth time for With Plan Client was refused because that membership already has 4 weekly times.
- Moving Test Client's Friday time kept the weekly count at 3.

Later on 21 December 2026, after the grid-click slot API:

- Owner `GET /api/owner/schedule/slot` returned Monday 09:00 with 2 athletes, Tuesday 18:00 with 3, and Wednesday 18:00 with 4.
- Clicking an empty Friday time added Test Client. Reschedule moved that time and kept Test Client at 3 weekly times. Cancel removed it. The mock 2/3/4 times were left in place afterwards.
- Adding With Plan Client was refused because that membership already has 4 weekly times.
- Athlete Sessions showed counts and `You`, with no other athlete names. The athlete slot click showed headcount only. `GET /api/owner/schedule/slot` as the athlete returned 403.
- Phone layout used day buttons. Desktop layout used the Monday-to-Sunday grid.

Later on 21 December 2026, after reschedule became owner-only:

- Athlete Sessions no longer shows Reschedule. Clicking a time shows the headcount only.
- `PATCH /api/client/schedule/[sessionId]` is gone and returns 404. An athlete `POST /api/owner/schedule/slot` returns 403.
- Anwar can still reschedule from the Sessions grid on phone and desktop. Moving Test Client from Monday 09:00 to Monday 10:00 and back kept that slot at 2 athletes.

Result of the 22 December 2026 security and scale check:

- Unsigned `/owner/dashboard` and `/client/dashboard` redirected to login. Owner and athlete APIs still returned 401 without a session, and 403 across roles.
- Login, owner Sessions, Payments search, Memberships, and athlete Sessions worked on phone and desktop. Athlete board responses still had counts and no other athlete names.
- Remaining weekly times stayed intact: Test Client 2 of 3, and the other planned athletes were full. The Add list offered only Test Client, `2 of 3 weekly times`.
- Payments now include athlete names from the API, and search looks up the whole ledger.
- A bounded load check added 200 temporary athletes, listed 206 clients across 3 pages, served 40 concurrent owner requests with 0 failures, then deleted the temporary athletes. The roster returned to 5 active athletes and 1 frozen athlete. No payments were invented and no unrelated athlete was frozen.
- Neon had 12 migrations applied, including `sessionVersion` and the new lookup indexes.
- Terra still returned 503 because the webhook secret is empty.

Result of the 23 December 2026 pentest and concurrency check:

- The same defensive checks passed again: unsigned pages redirect, APIs return 401 without a session and 403 across roles, athlete boards hide names, occupancy ignores `excludeSessionId`, OKOK rejects a non-image, and Terra stays 503.
- Remaining weekly times stayed intact: Test Client 2 of 3, and the other planned athletes were full.
- Before the lag fixes, 60 mixed owner and athlete requests had p50 6617 ms and p95 10677 ms, with 0 failures.
- After the lag fixes, 60 mixed requests had p50 763 ms and p95 2185 ms. 100 mixed requests had p50 533 ms and p95 1961 ms. Both runs had 0 failures.
- Prisma uses the Neon pooler with `connection_limit=30` and `pgbouncer=true`. `/api/health` confirmed the pooler host.
- There is still no HTTP load balancer, because the site is not deployed.
- A first uncached read can still take a few seconds because Neon is in us-east-1. Concurrent users then share the short caches.

Result of the 23 December 2026 UI and function check:

- Public, owner, and athlete pages were walked on desktop 1440×900 and phone 390×844. Login, sign-out, role redirect, Squad, Sessions add/reschedule/cancel, PT price, Add Client, athlete profile, payments, and the live timetable all worked.
- Athlete Sessions still showed counts and `You`, with no other athlete names. Owner Sessions still showed names.
- Pages had no horizontal overflow on either screen size.
- After the cleanup, Control Center, Analytics, the athlete dashboard, and the athlete profile count weekly times. API chips, the second Sessions countdown, the duplicate athlete goal line, nested link-and-button controls, unnamed dropdowns, and `1 records` / `1 sessions` copy were removed.
- A later pass the same day removed the leftover Add Client API chip, made empty filter menus say All statuses / All athletes / All plans, showed Analytics plans as Active, filled the empty Squad momentum card, stopped the duplicate LIVE DATA badge, and added a Sign in button when a verification link is missing.
- A final pass the same day gave the owner Progress page coach-facing OKOK steps, and sent an athlete who already chose a password away from the first-time set-password page.
- Test data quirks were left as they are: Test Client next billing 1 December 2025, latest weight 21 kg, duplicate 21 June 2026 readings, and assessment `asdsa`.

Result of the 23 December 2026 backend and database check:

- The working branch is `backend`. `/api/health` returned ok through the Neon pooler. All 12 migrations are applied.
- Neon had 2 owners, 6 athletes, 5 active, 1 frozen, 5 active plans, 16 weekly times, and 18 cash payments. No payment used another method. Weekly slots had no duplicates and no orphan rows. George Test is frozen and is not on the live board.
- Dashboard, Analytics, Squad, Payments, and the athlete profile matched those database counts: squad 6, cash this month $75, unpaid 3, overdue 5, upcoming sessions 7, completed sessions 54, Analytics sessions this month 74.
- Unsigned owner and athlete pages redirected to login. Unsigned APIs returned 401. Cross-role APIs returned 403. Athlete board returned 112 slots, marked Test Client’s Monday 09:00 and Wednesday 18:00 as theirs, and did not include other athlete names.
- Owner add, reschedule, and cancel on Friday restored Test Client to 2 of 3 weekly times. Adding a fifth time for With Plan Client was refused. Terra stayed 503. A non-image OKOK upload returned 400.
- A JSON body on the OKOK scan route had returned 500. That route now returns 400 and asks for a screenshot.
- Stored data left unchanged: marleine’s assigned plan is 4 sessions a week while the active membership is 6; Test Client and With Plan Client have an active membership with no end date.

## Not done yet

- The site is not deployed. Athletes cannot open it from their own phones away from this computer.
- There is no HTTP load balancer in front of Next.js until the site is deployed. The Neon pooler is the database load balancer.
- `NEXTAUTH_URL` is still localhost, so verification links only work on this computer.
- Resend is still on the test sender `onboarding@resend.dev`, so mail to a new athlete's own address needs a verified domain first.
- There is no installable home-screen app and no offline mode.
- Terra watch sync is present in code and switched off.
- `main` is not the branch with the current product.
- The first athlete password is still `1234` by product rule. Rate limiting and the forced password change are the controls around that rule.

## Rules for the next chat

- Read this file before changing code.
- Work on `backend`, then fast-forward `frontend`, and push those two branches when the user asks to update them.
- Do not push `main` unless asked.
- Do not commit `.env` or print Neon, NextAuth, Gemini, or Resend secrets.
- Do not invent payments, freeze unrelated athletes, or undo the cash-only rules.
- Do not claim the site reads the OKOK scale from the cloud. Anwar imports a screenshot.
- Do not turn Terra or n8n back on unless the user asks.
- After UI changes, check the page in the browser on a phone-sized screen and on a desktop screen.
- Keep this file updated when a later change alters branches, services, or product rules.
- If this file and the previous chat disagree, trust the code, the current git branch, and this file after it has been updated.
