# Handoff

Running log. Newest session first. Update this at the end of every session.

## 2026-08-23, session 1: infrastructure, brand, design system

### What exists now

Design system and app shell are in. Schema is still only `users` and
`push_tokens`. Everything below is live and verified.

| Thing | Where | State |
| --- | --- | --- |
| Neon Postgres 18 | project `elysiumhealth`, `aws-us-east-1`, org `Aatir` | live, verified over the HTTP driver |
| Vercel project | `elysiumhealth`, linked from `backend/` | deployed, aliased to `elysiumhealth.vercel.app` |
| Clerk app | `ElysiumHealth`, `app_3IKqJ79iFymE3bMThrYEzfArSxC` | development instance only |
| EAS project | `@aatirs7/elysiumhealth`, `88ddb4ec-ef11-49f7-809c-ce99431ec3c5` | created, no builds yet |
| Migration `0000` | `backend/drizzle/` | applied, `users` and `push_tokens` exist |

Live and checked: `GET /api/health` returns `{"ok":true,"db":"up"}`.
`/api/me` and `/api/push/register` both return 401 with no token, with a
malformed token, and with a correctly shaped but fake JWT.

### Secrets

`backend/.env.local` holds `DATABASE_URL`, `CRON_SECRET`, `ENCRYPTION_KEY`,
`CLERK_SECRET_KEY`. `app/.env` holds `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`. Both
are gitignored and were checked with `git check-ignore`.

Clerk keys were consolidated into `.env.local` rather than kept in a separate
`.env.clerk` the way elysiumvault does, because Next only auto loads `.env.local`
and the split file is a papercut there.

### Blocked, needs a human

1. **Apple credentials and TestFlight.** `eas credentials` is interactive only
   and Apple sign in needs 2FA. Nothing can build for a device until someone
   signs in. Needs an active Apple Developer Program membership.
2. **APNs push key.** Same gate. `expo-notifications` is configured and
   `/api/push/register` is live, but no notification can actually be delivered
   until the key exists. EAS can generate it during the first build.
3. **Vercel preview env vars.** Vercel CLI 54.9.1 rejects the exact
   `vercel env add NAME preview --value X --yes` command it recommends. Production
   and development are set, which is what TestFlight needs. Set preview in the
   dashboard if preview deploys ever matter.
4. **Google Health API.** Not started, and nothing depends on it. The Fitbit
   account still needs migrating to a personal Google account before any of it
   can begin. Biometrics are manual entry until then.

### Notes for next time

- iOS `expo prebuild` cannot run on Windows. EAS builds on macOS in the cloud so
  this does not block shipping, but native config errors will only surface
  during a cloud build. `npx expo config --type prebuild` is the local check.
- `newArchEnabled` is not a valid app.json key in SDK 55, the new architecture is
  the default. expo-doctor rejects it. elysiumvault still carries it.
- `expo-doctor` is at 20/20. Keep it there.

### Brand

The app icon is now the runner mark: the parent's four bracket arms with a
single circular void bitten from the centre, and a running figure inside it.
Source was a generated raster in `Downloads`. Two things were changed and the
shapes were not touched:

- Scaled so the mark fills 58 percent of the icon. It was 34 percent, which is
  far too much padding for a home screen icon.
- Remapped from pure black on near white to `ink` on `bg`. The original used
  #000000, which the project's own hard rules forbid. The shift is not visible
  at any size.

**Open inconsistency.** `brand/elysiumhealth/mark.svg` and both lockups still
carry the earlier Returned Circle idea, four separately bitten arms around a
solid disc. The icon now uses one central bite with a runner. These are two
different marks. Pick one and make the other match. The icon is also still a
raster, which is the exact flaw ElysiumHome's README calls out about its own
mark, so the fix is to hand author the runner version as SVG and regenerate the
icon from it.

### Design system notes

- `muted` is **#63706A**, not the spec's #6C7A73. The spec value measures
  4.06:1 on bg and 4.33:1 on surface, both under the 4.5:1 floor for normal
  text, and the token is used for real reading copy at 13 and 15. Darkened 8
  percent along the same hue. The palette tests hold the floor now.
- accent and ember desaturate to 1.24:1, which is indistinguishable. That is
  pinned as a test asserting they are NOT separable, so the consequence stays
  discoverable: anything using both for opposite states of the same element has
  to vary something non chromatic too.
- The eslint rules were split across two blocks at first, and flat config
  replaced rather than merged them, so the Text restriction silently stopped
  firing. They are one block now. All five rules were verified by writing
  deliberate violations and watching them fail.

### Train schema and library

All ten tables are live with every check constraint and the partial unique
index that enforces one active session per user. Verified by inserting a bad
movement pattern and watching the constraint reject it.

278 movements seeded. Ran twice: 278 before, 278 after, zero duplicate slugs,
so the slug upsert is genuinely idempotent. Coverage is push 65, pull 52,
squat 48, hinge 38, core 36, conditioning 28, carry 11.

The seed script validates before it writes anything. It rejects duplicate
slugs, non kebab slugs, unknown muscle names, a muscle listed as both primary
and secondary, and the trap that matters most: a bodyweight movement tracked as
weight_reps, which would record a weight of zero forever and poison volume and
every PR for it.

`GET /api/train/exercises` is live and returns 401 unauthenticated. Its filters
were verified directly against the database, including the array containment
one: primary or secondary glutes returns 85 rows against 18 for primary only,
so secondary muscle matching genuinely works.

The TanStack Query layer is wired: `apiFetch` with GET only retries, the query
client with mutations set to never retry, and focusManager and onlineManager
bound to AppState and NetInfo, without which a query fetched before the phone
went in a pocket stays fresh an hour later.

### Templates

Full read and write API. Block edits replace wholesale rather than diffing,
and the replace is a single CTE because the HTTP driver has no transactions.

**Two real bugs were found by testing this rather than assuming it worked**,
both now covered by `npm run test:templates` (20 checks against the live
database, cleans up after itself):

1. `any(${array}::uuid[])` does not work. Drizzle sends a JS array as a record
   and Postgres refuses the cast. Every occurrence is now `inArray()`.
2. The delete and insert CTEs share one snapshot, so the unique index on
   (template_id, position) rejected re-inserting position 0 while the old
   position 0 was being deleted in the same statement. Fixed by migration 0002
   making it DEFERRABLE INITIALLY DEFERRED, checked against the final state at
   commit. Migration 0003 is a deliberate no op that stops Drizzle regenerating
   a spurious index drop on every `db:generate`.

The foreign key from template_block_exercises to template_blocks DOES hold
across CTEs in one statement. That was verified, not assumed.

### Session engine

`localStore` over expo-sqlite, and `sessionStore` in Zustand. The snapshot
write and the outbox append share one transaction so they cannot disagree.
Hydration is synchronous, so the store is created already holding whatever was
on disk and there is no frame where the app claims no session.

Not yet wired: the flusher that drains the outbox, and the sessions sync API.
The store records ops correctly but nothing sends them yet.

### Auth and shipping

Sign in exists. One screen that tries sign in and falls through to sign up, so
there is no mode to choose. Sign out is on the Trends tab for now.

`npx expo export --platform ios` succeeds: 5.6MB bundle, all five font faces
included. That is the strongest local signal available that an EAS build will
work, since iOS prebuild cannot run on Windows.

### Next

The outbox flusher and `/api/train/sessions/sync`, then the active session
screen. Test the airplane mode and force quit procedure on a real device as
soon as a development build exists.
