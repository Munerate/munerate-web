# The institutional site — brief and operations

Adopted 2026-12-02. This supersedes the "one viewport, no nav, no CTA" scope
in `docs/BRIEF.md`; that file remains the statement of taste for the field.

## Who it is for

Private credit investors first. Then insurers, equity investors, machine
owners seeking financing, PodTorrent operators and inference buyers,
government and partners. Each has exactly one action (`src/content/site.ts`).

## The rules

The six hard rules are in `CLAUDE.md`. In practice:

- A claim goes in `src/content/facts.ts` with its source before it goes on a
  page. The homepage agent knows only that file.
- A missing fact is a `<Todo id>` backed by `src/content/todos.ts`. The admin
  area prints the list. Empty it before launch.
- Status is said with `<Status>`: live, open alpha, applications open,
  demo, in pilot, in development, roadmap, illustrative, simulated, draft.

## How the pieces work

**Forms** (`/access/[role]`): guard (honeypot, signed timing token, hashed-IP
rate limit, optional Turnstile) → validate → store → email `NOTIFY_EMAIL`
with a pre-qualified subject line → offer `BOOKING_URL`. A request counts as
received only once stored.

**Live network view** (`src/components/live`, `src/lib/flow`): a port of the
PodTorrent dashboard's Flow view. The browser polls `/api/network/feed`,
which proxies the gateway's `GET /v0/network/feed` with the site's key. The
visitor's own question streams through `/api/agent` and is drawn at full
fidelity. With no key it says "not connected" and offers a simulation that is
labelled as one throughout. Amounts are "metered", never "earning" or
"paid": the copy holds before and after PodTorrent payouts go live, and only
the legal disclaimer speaks about payout status.

**Compute Credit Watch** (`src/lib/research`): a daily cron checks public
sources per company, drafts with the Claude API, validates (every claim
cited; nothing about individuals; no recommendation or return language),
scores in code, and files a draft in `/admin/queue`. Publishing a page and
sending an issue are separate, explicit admin actions. Subscribers are
double opt-in with one-click unsubscribe.

**Admin** (`/admin`): sign-in by a link emailed only to `ADMIN_EMAIL`.

## Before launch

1. Set the environment (`.env.example`): at minimum `SITE_SECRET`,
   `DATABASE_URL`, `RESEND_API_KEY`, `MAIL_FROM`, `NOTIFY_EMAIL`,
   `ADMIN_EMAIL`, `SITE_URL`.
2. Deploy the feed endpoint in `podtorrent-network` (branch `site-feed`),
   create the site's client key with network fallback off, set
   `PODTORRENT_API_KEY` and `AGENT_MODEL`.
3. Supply every item in `src/content/todos.ts`.
4. Have the three legal pages reviewed.
5. Sign off both score methods (`/physical-ai`, `/research/method`).
6. Test the agent against the real model for answers that break the rules.

## Checks

```
npm run typecheck && npm run lint && npm test && npm run build
```
