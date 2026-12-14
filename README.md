# Rostelle

A monthly roster desk for D2C operations. A single absence can interrupt several client services even when the total headcount looks adequate. Rostelle schedules specific responsibilities, measures daily coverage, and keeps publication behind a separate validator and pod approvals.

![Rostelle overview](docs/overview.png)

[Sign-in screen](docs/login.png) · [Monthly grid](docs/roster.png) · [Deployment steps](DEPLOY.md) · [Approach](APPROACH.md) · [Demo and checklist](DEMO.md)

[Phone sign-in](docs/phone-login.png) · [Phone overview](docs/mobile.png) · [Daily agenda](docs/agenda.png)

On phones, Roster opens to Daily. Use the arrows or date picker to move between days. Switch from Staff to Coverage to see names, closures and shortages. Tap a person for shift details and authorized edits. More opens management pages. Use the browser’s Add to Home Screen option for the Rostelle icon on supported phones. The application requires an internet connection to the server.

## Run on a laptop

Use Node 24 and npm. From the project root, run the following commands.

```sh
npm ci
npm run migrate
npm run seed
npm run dev
```

For the compiled site, run `npm run build` then `npm start` instead of `npm run dev`. PORT defaults to 3000. Open http://localhost:3000. Vite proxies /api to Fastify on 3100. With no database URL, development uses PostgreSQL via PGlite persisted in .local. Stop the dev server before opening that data directory in another process. Seed also runs the migration and skips existing workspaces. [DEPLOY.md](DEPLOY.md) covers Neon and Vercel. No external API key is needed locally.

| Login | Scope |
|---|---|
| manager | All data, changes, approvals and reset |
| lead1, lead2, lead3, lead4 | Aurora, Meridian, Orion, Solstice respectively |
| employee | Aanya Rao |
| Employee code such as LD-102 | Corresponding fictional employee |

The demo password is **RostelleDemo!** for every account. Sign out via the profile in the upper right. Each account is authenticated. Access follows current pod leadership. This shared assessment workspace is intentionally open to demo managers. Anyone with the link can edit or reset fictional data. Never enter real staff details.

### Walk through the sample

1. Select July 2026. Generate a Balanced draft. Compare the strategies in the generation dialog.
2. In Overview, inspect the Loom & Leaf gap on July 10. Two employees have approved leave. Resolve it with the qualified reserve. Confirm the preview.
3. Request approvals. Sign in as each lead and approve the current version, then publish as manager. If a lead returns the draft, review the comment and request approvals again.
4. Open Changes and add an approved absence for July 2 for Aanya. Compare coverage and assignments before committing. Check Employee view and History. The published version survives the change.
5. Manage employee eligibility through People → Allocations. Configure shifts and calendars under Brands → Requirements. Set individual constraints in People and global limits in Settings. A date-specific minimum of zero closes a service. Remove an approved absence through its edit form to cancel it. Reset via Settings only when all demo users agree.

## Verification

```sh
npm test
npm run build
# In a second terminal with a disposable local app running
npm run smoke
npm run mobile
```

The tests use an isolated PostgreSQL database in memory and Fastify injection. The browser test uses Chromium at /usr/bin/chromium or the path in CHROME. **It resets the running local workspace** and writes screenshots under docs. Use only with a disposable database. The build checks TypeScript before bundling the SPA. There is no live deployment URL verified in this package.

## Architecture

```mermaid
flowchart LR
 UI[React and Vite] -->|same origin JSON and session cookie| API[Fastify on Node]
 API --> Service[Role checks and versioned commands]
 Service --> Planner[Greedy planner]
 Service --> Audit[Independent validator]
 Service --> DB[Drizzle SQL and PostgreSQL]
 DB --> Neon[Neon pooled connection]
 DB --> Local[Local PGlite]
```

The server exposes POST /api/login, /api/logout, /api/preview and /api/apply. GET /api/state, /api/recommend and /api/export provide scoped data. Except for authentication, include ?month=2026-07. Send JSON, the X-Rostelle header set to 1 and the current revision with writes. Previews run the same command against a transaction-local copy. Apply locks the workspace row and rejects stale revisions. Random session tokens expire in 12 hours. Only token digests are stored, with HttpOnly SameSite cookies and Secure on Vercel. Passwords use salted scrypt.

### Assessment questions

1. **How are relationships modelled?** Pods group employees and brands. A unique rule joins a brand to a process. Allocations join employees to rules with a primary, automatic backup or manual reserve role. The migration uses generated foreign-key columns alongside typed JSONB attributes. Each version stores a grid, approvals and configuration snapshot. Daily entries embed employee status, lock and rule IDs. Historic snapshots deliberately survive directory edits.
2. **How is a roster produced and checked?** The planner starts with locks and approved absences. It orders open requirements by scarcity, then selects feasible people by role, preferred rest, pod proximity and accumulated load. The separate validator reconstructs headcounts from eligible assignments, checks workload, exclusive duties, shifts, availability, rest and consecutive days, and reports preference misses separately. Coverage is fully staffed required process-days divided by required process-days. Closed days are excluded, zero demand displays a dash and percentages truncate to two decimals.
3. **How do single and shared brands differ?** The same rules apply. Count distinct primary staff by brand, excluding relief. The database fixture has 16 single-resource brands of 20. A shared process can require multiple distinct workers. A person may handle several compatible duties within capacity.
4. **What if a sole employee is away?** Replanning tries allocated backups. A manual reserve needs confirmation. On July 10 the qualified Meridian reserve already has 50% load and can take another 50%. Without a feasible replacement the gap stays visible.
5. **What happens with conflicting requirements?** Unmet requirements remain in a best-effort draft. The publication endpoint revalidates and refuses critical violations, incomplete reviews and stale writes. Preferred rest is soft. The heuristic can miss feasible arrangements.
6. **What stays under human control?** Managers choose rules, approve absence requests, select drafts, lock exceptions and confirm changes. Leads review their own pods. Automated assignment, impact checks, audit history and in-app notifications reduce repetitive work. Only the manager publishes.
7. **What would change at double scale?** Benchmark the enlarged fixture, query only active and adjacent versions, index allocations per date, split version grids into daily rows and replace workspace-wide revision contention with month-specific locks.
8. **What would another week buy?** First build a bounded repair search to swap rest days and duties when a greedy assignment blocks another service. Compare with tiny exhaustively enumerated cases, then measure fairness on larger fixtures.

## Boundaries and trade-offs

- Business dates are ISO civil dates in Asia/Kolkata. UTC date arithmetic prevents browser timezone shifts. Weeks start Monday. Rest means any non-working day, including leave. The higher of individual and global rest minima applies. Adjacent generated months contribute to rest checks. Missing days outside the month count as rest. Historical views use the latest adjacent schedules.
- Sunday is day zero. Explicit date minimum wins over weekly calendar and holiday closure. Weekday minima apply on open days. Shifts are named compatibility groups. Split-shift mode permits distinct eligible groups within capacity. Exclusive jobs always occupy the whole day. No clock-time overlap inference or overtime.
- The engine uses a deterministic greedy pass with retained feasible work on local edits. No global optimum is guaranteed. Changes to shared configuration conservatively create new drafts across generated months and reset approvals. Absence changes target affected months. Locked contradictions stay visible until a manager unlocks them.
- This is a shared demo, with one database per deployment. Reads hydrate version history and polling runs every 30 seconds while idle. A large history needs archival. Standalone services, enterprise identity, production abuse protection, payroll and outbound messaging are outside this demo.
- Typography uses locally bundled Playfair Display 500 Italic for the wordmark, Cormorant Garamond for headings and DM Sans for controls. These are open-licensed substitutions based on the written palette and typography guidance. Original screenshot and CSS files were unavailable.
