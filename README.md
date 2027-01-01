# Employee Management System

**Live demo:** <https://ems-client-f6s8.onrender.com> (administrators) and
<https://ems-client-f6s8.onrender.com/employee/login> (employees). Sign-ins are given out on request. The API
is on a free plan, so the first visit after a quiet spell can take a while to wake it.

A full-stack HR system: an **administrator back office** (employees, departments, leave, attendance and
shifts, payroll, inventory, onboarding and offboarding documents, HR tickets, roles and permissions, audit
log) and a separate **employee portal** (profile, attendance, leave requests, borrowed equipment, HR
tickets). The API also serves job openings and applications, which the client has no screens for.

- **Server:** Node 22, Express 5, MongoDB (Mongoose), Socket.IO for live notifications
- **Client:** React 19 (Create React App), React Router 7, TanStack Query, Tailwind CSS + Flowbite
- **Tests:** 378 server tests (`node --test`; 6 of them need a local MongoDB and are skipped without one)
  and 102 client tests (Jest), run by GitHub Actions on every push

## Screenshots

Taken with made-up sample data.

![Administrator dashboard: attendance counts, leave waiting for a decision, holidays](docs/screenshots/dashboard.jpg)

![Employee portal home: greeting, the employee's details and updates](docs/screenshots/employee-portal.jpg)

## Offboarding and the rehire tag

Employees leave through the **Offboarding** page, in two steps:

1. **Start:** how they are leaving and their last working day. They stay active during the notice period,
   and their offboarding document checklist opens.
2. **Complete:** on or after the last working day. HR must tag them **rehireable** or **non-rehireable**
   (non-rehireable needs a reason), and nobody may still report to them. They become inactive and lose
   portal access. Documents can still be collected afterwards.

The page also shows clearance: required documents verified, equipment returned, direct reports moved and
leave decided. A rehireable employee can be rehired, which keeps the earlier offboarding as history. A
non-rehireable one cannot be rehired or deleted, and their government ID numbers cannot be used on another
record. The employee edit form can no longer switch an active employee to inactive.

The checklist lines are managed under **Document Requirements**. The server adds the standard onboarding or
offboarding lines on start-up when that checklist has none.

## Notifications

The bell in the top bar shows the latest notifications and updates live. **View all notifications** opens
every one of them, a page at a time, for administrators (`/notifications`) and employees
(`/employee/notifications`).

## HR tasks

Administrators keep HR's own to-do list on the **HR Tasks** page (`/hr-tasks`), and the tasks show under
**Coming up** on the dashboard, which can add to them too. A task has a title, a due date and can repeat every
month. A one-time task that is past its date shows as overdue until it is removed.
Anyone who can see the dashboard can read the list; changing it takes the permission to edit employees.
Employees do not see it.

## HR tickets

Employees send HR a ticket (a description of up to 2000 characters) from **HR Tickets** in the portal, and
follow its status there. Each new ticket raises a notification in the navbar bell of every administrator
with `tickets:view`, showing the sender and the start of the description. Administrators review them on their own **HR Tickets** page and move each between
`open`, `in_progress`, `resolved` and `closed`.

Seeing the page needs the `tickets:view` permission and changing a status needs `tickets:edit`. **An
existing install does not grant these by itself:** tick them under Permissions (then sign in again), or run
`node scripts/grantFullAccess.js <username>` from `server`.

## Organization, documents and pay

- **Departments and positions** are managed under Organization, and the employee forms list them. Employees
  store the department's id, so a renamed department shows its new name everywhere. Position titles are
  still stored as text: renaming one does not change the employees who already hold it, and the edit form
  shows the old title as "no longer listed". A department with positions or employees cannot be deleted.
  A database from before employees stored the id needs `node scripts/assignDepartmentIds.js` run once from
  `server` (it previews; `--apply` writes).
- **Document files:** each checklist line takes one PDF, PNG or JPEG, checked by its content. Files are
  stored in MongoDB (collection `documentfiles`) and limited as below; the checklist shows the usage.

  | Limit | Default | Setting |
  | --- | --- | --- |
  | One file | 5 MB (15 at most) | `DOCUMENT_MAX_FILE_MB` |
  | Current files per employee | 25 | `DOCUMENT_MAX_FILES_PER_EMPLOYEE` |
  | Current files per employee, together | 50 MB | `DOCUMENT_MAX_MB_PER_EMPLOYEE` |
  | Everything stored, removed files included | 400 MB | `DOCUMENT_MAX_TOTAL_MB` |

  Replacing or removing a file frees the employee's share but not the storage, since the old file is kept.
  Uploads are checked one at a time, which holds the limits on a single server process.
- **Deductions** (Time & Pay) are a fixed amount, a percent of pay or a bracket table, taken from gross pay
  or from what is left after the gross ones. Amounts are per payroll cut-off.
- **Tax Table** holds the income tax: annual earnings and the percent deducted from the earnings in each
  bracket. Payroll shares the annual tax over 24 cut-offs and takes it after the contributions.
- **Generate payroll** on the Payroll page saves a period's figures. Until then the page shows a preview
  from the current rates, attendance, deductions and tax table. Generating again replaces the saved figures.
- **Sample payroll data:** with `SEED_SAMPLE_PAYROLL=true` (set for the Render demo) the server fills in
  made-up SSS, TIN, PhilHealth and Pag-IBIG numbers (they start with 99), the three contributions and the
  Philippine tax table wherever they are missing. Leave it off for real records, and check the current
  government rates before relying on them.
- **Final pay** is on the Offboarding page: unpaid salary, plus one twelfth of the year's earnings from
  attendance (13th month), plus unused paid leave at the daily rate, less deductions on the unpaid salary
  and any lines HR adds. It is not stored, and it does not know about 13th month or salary already paid.
  Check it before paying, and attach the export to the "Final pay computation" document.
- **Deleting an employee** is for a record made by mistake. Anyone with leave, attendance, pay rate,
  equipment or offboarding history cannot be deleted. Records orphaned by earlier deletions are not
  cleaned up.
- **Soft delete:** employees, and their documents, files, shift schedule, job applications, notifications,
  leave balances, emergency contacts and tickets, are never erased. Employment types and work shifts are
  kept the same way. Deleting one sets `deletedAt`, and the app then behaves as if it were gone. There is
  no restore screen: it takes an edit in the database. Other things (departments, attendance, inventory and
  so on) are still deleted outright. At start-up the server replaces the older unique indexes, so a deleted
  record does not block a new one with the same email.

  To run the database tests, name an empty throwaway database starting with `ems_test_` (it is dropped
  afterwards): `$env:MONGO_TEST_URI = "mongodb://127.0.0.1:27017/ems_test_local"`, then `npm test`.

## Payroll periods and daily time records

**Payroll periods** are the 1st to the 15th and the 16th to the end of every month (the 30th in most
months), from October 2026. Nobody types them in: the server's payroll period job creates them when it
starts and every day at 00:05 on the workplace clock, filling in any it missed. To run the job from an
outside scheduler instead, such as cron or a Render Cron Job, run this from `server`:

```powershell
npm run job:payroll-periods
```

**The daily time record** (collection `attendances`, one per employee per day) works these out itself:

| Field | Meaning |
| --- | --- |
| `isHoliday` | The day is in the holiday calendar. Adding, moving or deleting a holiday updates its records |
| `overtimeHours` | One for each full hour past the shift's scheduled end. Every full hour on a day the shift does not cover; 0 without a shift |
| `nightHours` | Full hours worked between 10 PM and 6 AM |
| `nightDifferential` | True on a night shift (any scheduled hour between 10 PM and 6 AM), or after any night work |
| `lunchTime`, `overbreak` | Minutes out to lunch, and minutes beyond what the shift allows (60 without a shift) |

Each clock time is also kept as a **punch** (collection `punches`: `ClockIn`, `LunchStart`, `LunchEnd`,
`ClockOut`). Correcting a time deactivates the old punch and adds a new one; deleting a record deletes its
punches. `GET /attendance/:id/punches` lists them.

**Premium pay.** Gross pay is basic pay (hours worked times the hourly rate) plus these, which follow the
Philippine Labor Code's minimum rates (`server/src/domain/payroll/premiumRules.js`):

| Premium | Added on top of basic pay |
| --- | --- |
| Overtime | 25% of the rate per overtime hour; 30% of the holiday rate on a holiday |
| Night differential | 10% of the day's rate per night hour |
| Regular holiday | 100% of the rate for every hour worked |
| Special non-working day | 30% of the rate for every hour worked |

Each holiday is marked **regular** or **special** on the Holidays page; ones saved earlier count as
regular. Final pay includes the premiums in the unpaid salary, and works out the 13th month on basic pay
only.

Not covered:

- pay for a regular holiday that was not worked
- the rest-day premium (work on a rest day is paid as overtime, at 25% instead of the Labor Code's 30%)
- night differential on the overtime rate (the two are added, not multiplied)
- splitting an overnight shift between two calendar days (the day of time in decides the holiday)

Records written before these fields existed earn no overtime or night premium.

## Dashboard milestones

The dashboard lists work anniversaries 7 weeks ahead and birthdays 2 weeks ahead (birthdays need a birth
date on the employee). Both lead times, and any further yearly milestone, are entries in
`server/src/domain/milestone/milestoneRules.js`. A daily job (`server/src/infrastructure/jobs/milestoneJob.js`)
hands the same list to its listeners; the only one so far writes the counts to the server log.

## Repository layout

```
.
├── client/            React single-page app
├── server/            Express API
├── docker-compose.yml API + client + MongoDB for local use
├── render.yaml        Render deployment blueprint
└── .github/workflows/ci.yml
```

## Running it

### With Docker

```powershell
docker compose up --build
```

The client is on <http://localhost:3000>, the API on <http://localhost:8080> (port 3002 inside the
container) and MongoDB on 27017. On an empty database the server creates a first administrator from
`USERNAME` and `PASSWORD` in `docker-compose.yml`. The compose file holds throwaway development secrets:
do not reuse them.

### Without Docker

You need Node 22 and a MongoDB database (a local one, or a free Atlas cluster).

```powershell
cd server
copy .env.example .env      # then set MONGO_URI
npm ci
npm start                   # API on http://localhost:3002 (npm run dev restarts it on changes)
```

```powershell
cd client
npm ci
$env:API_PROXY_TARGET = "http://localhost:3002"
npm start                   # app on http://localhost:3000
```

The app calls the API at `/api` on its own address, and the development server forwards that to
`API_PROXY_TARGET` (default `http://localhost:8080`, the Docker port). Live notifications connect straight
to `REACT_APP_SOCKET_URL` (same default), so set it too to get them when the API runs elsewhere.

### Signing in

| Who | Address | Account |
| --- | --- | --- |
| Administrator | <http://localhost:3000/login> | The first administrator (see [Configuration](#configuration)) or a seeded one, by username |
| Employee | <http://localhost:3000/employee/login> | An employee's email and the portal password an administrator set on the Add or Edit Employee screen |

### Sample data

Run these from the `server` folder, with `MONGO_URI` in the environment or in `server/.env`. Each is safe
to run again. Run `seed.js` first: leave approvals and pay rates are recorded against its administrator.

| Script | Creates |
| --- | --- |
| `node scripts/seed.js` | Two development administrator accounts and their roles (see `src/domain/role/defaultAccounts.js`) |
| `node scripts/seedDepartments.js` | The four standard departments and their positions, adding any that are missing |
| `node scripts/seedSampleOrganization.js` | 50 more sample departments with two positions each (100 positions) |
| `node scripts/seedEmployees.js` | 100 sample employees across the four standard departments, which it adds if missing (no portal passwords) |
| `node scripts/seedLeaves.js` | Leave types, balances and filed leave for the employees (adds three if there are none) |
| `node scripts/seedPayroll.js` | An hourly rate and time records from 1 October to 22 November 2026 for the employee `user@gallium31.com`, who must already exist |
| `node scripts/seedInventory.js` | 20 inventory items |
| `node scripts/seedHolidays.js` | The Philippine holidays of 2026 and 2027 (the 2027 Eid dates are not proclaimed yet) |

The server itself creates the standard departments, positions and document checklists at start-up when
there are none.

The seeded accounts have well-known passwords. Never seed a database that real people can reach.

## Configuration

All server settings are environment variables, read in `server/src/infrastructure/config/config.js`.
`server/.env.example` lists most of them, but not the first administrator or the token lifetimes. The
important ones:

| Variable | Purpose |
| --- | --- |
| `MONGO_URI` | MongoDB connection string (required) |
| `PORT` | API port (default 3002) |
| `JWT_SECRET`, `REFRESH_TOKEN_SECRET`, `EMPLOYEE_JWT_SECRET` | Token signing secrets, three different random values. There are no defaults: see below |
| `ACCESS_TOKEN_TTL`, `EMPLOYEE_TOKEN_TTL` | How long an access token lasts for administrators and employees (default `15m` each) |
| `REFRESH_TOKEN_TTL` | How long a sign-in can be renewed after it was last used, for both (default `7d`) |
| `USERNAME`, `PASSWORD`, `FIRST_NAME`, `LAST_NAME`, `EMAIL` | First administrator, created with full access when the database has none and all five are set |
| `DOCUMENT_MAX_*` | Upload limits for document files (see the table above) |
| `DEMO_ACCOUNTS` | Shared demo sign-ins that cannot change their own password (see [Sharing a demo](#sharing-a-demo)) |
| `CORS_ORIGINS` | Browser origins allowed to call the API (comma-separated; empty allows any, without cookies) |
| `TRUST_PROXY` | Number of reverse proxies in front of the API (Render: 1) |
| `RATE_LIMIT_*`, `AUTH_RATE_LIMIT_*` | Per-IP limits: general API, and the stricter one for sign-in |
| `WORK_UTC_OFFSET_MINUTES` | The workplace clock for shifts and lateness (default 480, UTC+8) |

The client's settings are baked in by Create React App at build time: `REACT_APP_API_URL` (default `/api`,
which should stay on the client's own address so the refresh cookie works) and `REACT_APP_SOCKET_URL` (the
API's public address, for live notifications).

A signing secret that is missing, publicly known or the same as another is replaced by a random one when
the server starts, with a warning. The server stays safe, but everyone is signed out at each restart. To
generate a value (run it once per secret):

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

On Windows the system already defines `USERNAME`, which takes priority over the one in `server/.env`.

## Sharing a demo

Name the sign-ins you hand to visitors in `DEMO_ACCOUNTS` (administrator usernames and employee emails).
They cannot change their own password, so one visitor cannot lock out the next. `render.yaml` names
`recruiter` and `demo.employee@gallium31.test`; create those two accounts yourself:

1. Under **Roles**, add a role with only the `view` permissions.
2. Under **Administrators**, add `recruiter`, then give it that role under **Role Assignments**.
3. Add an employee with the email above and set a portal password.

The lock covers passwords only. What the accounts may otherwise change is up to their permissions, and an
employee account can still file leave and tickets and clock in. Never leave the accounts from
`scripts/seed.js` with their published passwords on a database that is online.

The dashboard only counts real days, so a demo looks empty once its time records are old. Before sharing it,
fill in made-up records for the last 30 days from the `server` folder, with `MONGO_URI` pointing at the
demo's database:

```powershell
node scripts/seedRecentAttendance.js
```

That only previews. Add `--apply` to write them (`--days=N` changes how far back it goes, up to 90). It adds
records for working days that have none and changes no existing one. It skips holidays, approved leave and
employees with no salary or hourly rate. Payroll counts these records, so never run it on a database that
holds real attendance.

## Access and passwords

- **Permissions are enforced on every administrator route.** Which permission each route needs is listed in
  one file, `server/src/presentation/http/middleware/permissionPolicy.js`. A route in a guarded group that
  has no rule there is refused. Positions and employment types share the Departments permissions;
  offboarding, emergency contacts and job openings use the Employees ones; payroll, deductions and final
  pay use the Salary Rates ones; managing administrator accounts needs `role-assignments:create`.
- **A new administrator can do nothing** until given a role under **Role Assignments**. Changes to roles
  reach a signed-in administrator when the access token renews (up to 15 minutes), or at the next sign-in.
- **No anonymous registration.** Signed-in administrators add others on the **Administrators** page.
- **Somebody can always manage access.** If, at start-up, no active administrator can edit roles and assign
  them, the server gives the `Administrator` role, with every permission, to the configured first
  administrator (matched by email, then username) or else the oldest one, and logs who. To choose someone
  yourself, run this from `server` with `MONGO_URI` set: `node scripts/grantFullAccess.js <username>`.
- **Passwords** are 8 to 72 characters. Administrators change their own on their profile, opened from their
  name in the top bar (which signs them out everywhere), and reset a colleague's on the Administrators page. Employees change theirs on
  their portal profile; an administrator resets it on the Edit Employee screen. Either ends the employee's
  other sessions; an access token already issued keeps working until it expires (15 minutes by default).
- **HTTPS only.** The API answers HTTPS requests with `Strict-Transport-Security` (one year, subdomains
  included), so browsers stop trying plain HTTP. Render adds the same header to the web app itself.
- **Staying signed in.** Both sign-ins use a short access token and a 7-day refresh token, each in an
  `HttpOnly`, `SameSite=Strict` cookie (`Secure` over HTTPS) that scripts cannot read. Live notifications
  connect straight to the API, so they sign in with a one-minute ticket instead. The app renews the
  access token by itself, so closing the tab or the browser does not sign you out, and signing out in one tab
  signs out the others. A replaced refresh token still works for 30 seconds, in case a reload cuts off the
  answer that carried the new one. Each account can be signed in on up to 10 devices,
  each with its own session: signing out ends only that device, while a password change ends them all.

## How the code is organised

Both halves follow the same layering, so the same idea is easy to find on each side. Code depends
inward: the outer layers know about the inner ones, never the reverse.

### Server (`server/src`)

```
domain/           Plain entities and rules: Employee, LeaveRequest, Item, pagination, errors. No Express, no Mongo.
  interfaces/     The base Repository and each repository's interface, which infrastructure implements.
application/      Use cases ("what the system does"). Talk to repositories and ports, never to Express or Mongoose.
  ports/          Interfaces for things the use cases need from outside: PasswordHasher, TokenService, NotificationPublisher.
  shared/         createCrudUseCases: list, page, get, add, update, remove, shared by simple entities.
infrastructure/   The real implementations.
  persistence/mongo/   Mongoose models and the Mongo*Repository classes.
  security/            Bcrypt password hashing and JWT tokens.
  realtime/            Socket.IO server and the notification publisher.
  config/              Environment variables.
presentation/http/ Express: app.js, routes/, middleware/, validation/.
container.js      Wires it together: builds each repository and use case and exports them.
```

How a request flows, for example `GET /inventory`:

1. `index.js` creates the app with `createApp(useCases)` and attaches Socket.IO to the same HTTP server.
2. `app.js` runs the middleware in order: CORS, rate limiting, JSON body parser, audit logging,
   permission policy.
3. The permission policy runs `requireAuth`, which verifies the access token, and checks that it grants
   `inventory:view`.
4. The route (`routes/inventoryRoutes.js`) calls a use case (`inventoryUseCases`), which calls the
   repository. Use cases that write also validate their input.
5. `MongoInventoryRepository` queries MongoDB through `ItemModel`.
6. Errors thrown anywhere (`NotFoundError`, `ValidationError`, `ForbiddenError`) reach `errorHandler`, which turns
   them into the right HTTP status.

Things worth knowing:

- **`createApp` owns no state.** Every use case is passed in, and optional ones switch whole route groups on
  or off. That is why the tests can build the app with in-memory fakes (`server/tests/fakes.js`) and
  need no database.
- **Two sign-in systems.** Administrators and employees have separate tokens, signed with separate secrets,
  so an employee token can never act as an administrator. Employee routes live under `/employee-portal`.
- **Roles and permissions.** A role grants permission strings such as `salary-rates:view`.
  The permission policy checks the `permissions` claim inside the access token, so no database lookup
  is needed per request. Access tokens last 15 minutes; refresh tokens last 7 days and rotate.
- **Audit log.** The audit middleware records who changed what.
- **Notifications.** When someone files leave, the manager is notified, and when an employee sends an HR
  ticket, the administrators who can see tickets are. The use case calls the `NotificationPublisher` port,
  and Socket.IO pushes it to the browser. An administrator notification can require a permission; it is then
  listed, counted and pushed only for those whose token carries it.
- **Health check.** `GET /health` always answers while the process is up and reports the database state,
  but never depends on it, so a slow database does not make Render restart a healthy server.

### Client (`client/src`)

```
domain/           Entities and validation rules shared by forms and tests.
validation/       Name and phone number rules.
application/      Use cases the UI calls (auth, employees, departments, leave).
infrastructure/   Everything that touches the outside: http/ (axios client, HttpRepository), repositories/,
                  realtime/ (Socket.IO), storage/ (tokens), export/ (CSV and PDF), config/.
hooks/            TanStack Query hooks (createCrudHooks, useEntities), server-side table state, notifications.
resources/        One config per list screen: its columns, hooks and extra row buttons.
components/       Shared UI: DataTable, PageLayout, charts, sidebar, forms.
pages/            Screens: sign-in, dashboard, employee CRUD, offboarding, payroll, HR tickets, roles,
                  administrators, documents, and the employee portal.
context/          Sign-in state for administrators and employees.
container.js      Wires repositories to use cases.
```

The pattern that saves the most code is the **resource**. A file in `resources/` (for example `inventory.jsx`)
describes one entity: its columns, the hooks for load, create, update and delete, and any extra row
buttons. `resources/index.js` lists them all, and from that list:

- `App.js` builds the list, add and edit routes,
- the sidebar builds its links,
- `ResourceListPage` renders the table with Add, Edit and Delete,
- `DataTable` handles server-side search, sort and paging.

Adding a simple new screen is therefore a new resource file, listed in `resources/index.js`, plus its server
side: the routes, mounted in `app.js`; a permission module in `server/src/domain/role/permissions.js`; and
rules in `permissionPolicy.js`, with the new path added to its `GUARDED` list. Without that entry, a route
you forget to give a rule is not refused.

## Tests and CI

```powershell
cd server; npm test                              # node --test, in-memory fakes, no database needed
cd client; $env:CI = "true"; npm test -- --watchAll=false
```

`.github/workflows/ci.yml` runs two jobs on every push to `master` or `main` and every pull request:

1. **Server tests:** `npm ci` then `npm test` on Node 22, with a throwaway MongoDB service so the
   database tests (skipped locally unless `MONGO_TEST_URI` is set) run too.
2. **Client tests and build:** `npm ci`, the Jest tests, then a production build, so a change that breaks
   the build is caught before Render sees it.

That is the CI half. The CD half is Render: see Deployment below.

## Deployment

`render.yaml` is a Render Blueprint: an Express web service (`ems-api`) and a static site (`ems-client`).
MongoDB is not hosted by Render. Create an Atlas cluster and give its connection string to Render as
`MONGO_URI`. Set `CORS_ORIGINS` to the client's public URL, and `REACT_APP_SOCKET_URL` and the `/api/*`
rewrite to the API's. The rewrite must be listed above the `/*` one: without it sign-ins do not survive a
reload.

**Continuous deployment.** Both services have `autoDeployTrigger: checksPass`: a push to the branch Render
follows is built and deployed only after the CI workflow above has passed for that commit. If a check fails,
or the commit has none, Render skips the deploy and the running version stays up. The API is only routed
traffic once `/health` answers 200. Render applies the setting when the Blueprint is synced; for a service
that already exists, you can also set it in the dashboard (service, Settings, Auto-Deploy, "After CI Checks
Pass"). A change that must go out regardless can be deployed by hand with "Manual Deploy".
